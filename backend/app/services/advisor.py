from datetime import date, timedelta
from typing import Any, Callable, Dict, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import asc, desc

from app.models.models import Crop, CropShelfLife, Mandi, MarketPrice, Profile, TransportCost
from app.services.geo import haversine_km, estimate_default_transport_cost
from ml.predict import generate_price_forecast


def compute_horizon_net(
    quantity: float,
    price_per_quintal: float,
    transport_per_quintal: float,
    other_per_quintal: float,
    storage_cost_per_quintal_per_day: float,
    spoilage_rate_per_day: float,
    hold_days: int,
    weather_penalty_per_quintal: float = 0.0,
) -> Dict[str, float]:
    """
    Deterministic net return formula:
      spoilage_loss(h) = price * spoilage_rate_per_day * h
      storage_cost(h)  = storage_cost_per_quintal_per_day * h
      net(m, h)        = quantity * (price - transport - other - storage_cost(h) - spoilage_loss(h) - weather_penalty)
    """
    spoilage_per_qtl = price_per_quintal * spoilage_rate_per_day * hold_days
    storage_per_qtl = storage_cost_per_quintal_per_day * hold_days
    net_per_qtl = (
        price_per_quintal
        - transport_per_quintal
        - other_per_quintal
        - storage_per_qtl
        - spoilage_per_qtl
        - weather_penalty_per_quintal
    )
    return {
        "spoilage_loss_per_quintal": round(spoilage_per_qtl, 2),
        "storage_cost_per_quintal": round(storage_per_qtl, 2),
        "weather_penalty_per_quintal": round(weather_penalty_per_quintal, 2),
        "net_per_quintal": round(net_per_qtl, 2),
        "total_net_return": round(quantity * net_per_qtl, 2),
    }


def evaluate_sell_or_hold_decision(
    best_sell_now: Dict[str, Any],
    best_hold: Optional[Dict[str, Any]],
    quantity: float,
    min_uplift_pct: float = 0.03,
    min_uplift_per_quintal: float = 1.0,
) -> Dict[str, Any]:
    """
    Recommend 'HOLD' only if best_hold.net exceeds best_sell_now.net by
    max(min_uplift_pct * abs(best_sell_now.net), quantity * min_uplift_per_quintal).
    """
    sell_net = float(best_sell_now["total_net_return"])
    threshold_inr = max(abs(sell_net) * min_uplift_pct, quantity * min_uplift_per_quintal)

    if best_hold is None:
        return {
            "verdict": "SELL_NOW",
            "chosen": best_sell_now,
            "hold_days": 0,
            "uplift_vs_sell_now": 0.0,
            "threshold_required": round(threshold_inr, 2),
            "insufficient_hold_data": True,
        }

    hold_net = float(best_hold["total_net_return"])
    uplift = round(hold_net - sell_net, 2)

    if uplift > threshold_inr:
        return {
            "verdict": "HOLD",
            "chosen": best_hold,
            "hold_days": int(best_hold["hold_days"]),
            "uplift_vs_sell_now": uplift,
            "threshold_required": round(threshold_inr, 2),
            "insufficient_hold_data": False,
        }

    return {
        "verdict": "SELL_NOW",
        "chosen": best_sell_now,
        "hold_days": 0,
        "uplift_vs_sell_now": uplift,
        "threshold_required": round(threshold_inr, 2),
        "insufficient_hold_data": False,
    }


def build_advisor_recommendation(
    db: Session,
    farmer: Profile,
    crop_id: str,
    quantity_quintals: float,
    variety: Optional[str] = None,
    origin_lat: Optional[float] = None,
    origin_lng: Optional[float] = None,
    storage_cost_per_quintal_per_day: float = 0.0,
    max_distance_km: float = 150.0,
    min_uplift_pct: float = 0.03,
    min_uplift_per_quintal: float = 1.0,
    weather_penalty_fn: Optional[Callable[[Mandi, int], Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    crop = db.query(Crop).filter(Crop.id == crop_id, Crop.is_active.is_(True)).first()
    if not crop:
        raise ValueError("Selected crop not found or inactive.")

    shelf_life_row = db.query(CropShelfLife).filter(CropShelfLife.crop_id == crop.id).first()
    shelf_life_days = shelf_life_row.shelf_life_days if shelf_life_row else 5
    spoilage_rate_per_day = shelf_life_row.spoilage_rate_per_day if shelf_life_row else 0.02
    shelf_life_notes = shelf_life_row.notes if shelf_life_row else "Assumption – editable by admin"
    horizon_max = min(shelf_life_days, 7)

    lat = origin_lat if origin_lat is not None else (farmer.latitude or 11.0168)
    lng = origin_lng if origin_lng is not None else (farmer.longitude or 76.9558)

    custom_costs = {
        tc.mandi_id: tc
        for tc in db.query(TransportCost).filter(TransportCost.user_id == farmer.id).all()
    }

    mandis = db.query(Mandi).filter(Mandi.is_active.is_(True)).all()
    today = date.today()
    freshness_cutoff = today - timedelta(days=30)

    sell_now_candidates: List[Dict[str, Any]] = []
    hold_candidates: List[Dict[str, Any]] = []
    best_by_day: Dict[int, Optional[Dict[str, Any]]] = {h: None for h in range(0, horizon_max + 1)}

    for m in mandis:
        dist_km = haversine_km(lat, lng, m.latitude, m.longitude)
        if dist_km > max_distance_km:
            continue

        pq = db.query(MarketPrice).filter(
            MarketPrice.crop_id == crop.id,
            MarketPrice.mandi_id == m.id,
            MarketPrice.verification_status == "verified",
        )
        if variety:
            v_match = pq.filter(MarketPrice.variety.ilike(f"%{variety}%")).order_by(asc(MarketPrice.price_date)).all()
            hist_rows = v_match if v_match else pq.order_by(asc(MarketPrice.price_date)).all()
        else:
            hist_rows = pq.order_by(asc(MarketPrice.price_date)).all()

        if not hist_rows:
            continue

        latest = hist_rows[-1]
        if latest.price_date < freshness_cutoff:
            continue

        tc = custom_costs.get(m.id)
        transport_qtl = tc.transport_cost_per_quintal if tc else estimate_default_transport_cost(dist_km)
        other_qtl = tc.other_cost_per_quintal if tc else 25.0

        # h = 0 (Sell now)
        w0 = weather_penalty_fn(m, 0) if weather_penalty_fn else {"penalty_per_quintal": 0.0, "risk_level": "Unavailable", "summary": None}
        net0 = compute_horizon_net(
            quantity=quantity_quintals,
            price_per_quintal=float(latest.modal_price),
            transport_per_quintal=float(transport_qtl),
            other_per_quintal=float(other_qtl),
            storage_cost_per_quintal_per_day=storage_cost_per_quintal_per_day,
            spoilage_rate_per_day=spoilage_rate_per_day,
            hold_days=0,
            weather_penalty_per_quintal=float(w0.get("penalty_per_quintal", 0.0)),
        )
        cand0 = {
            "mandi_id": m.id,
            "mandi_name": m.name,
            "mandi_name_ta": m.name_ta,
            "district": m.district,
            "distance_km": dist_km,
            "hold_days": 0,
            "target_date": today.isoformat(),
            "price_per_quintal": round(float(latest.modal_price), 2),
            "transport_per_quintal": round(float(transport_qtl), 2),
            "other_per_quintal": round(float(other_qtl), 2),
            "latest_price_date": latest.price_date.isoformat(),
            "source": latest.source,
            "data_category": latest.data_category,
            "verification_status": latest.verification_status,
            "model_name": "Latest Verified Modal Price",
            "mae_score": 0.0,
            "observations": len(hist_rows),
            "weather_risk": w0.get("risk_level", "Unavailable"),
            "weather_summary": w0.get("summary"),
            **net0,
        }
        sell_now_candidates.append(cand0)
        if best_by_day[0] is None or cand0["total_net_return"] > best_by_day[0]["total_net_return"]:
            best_by_day[0] = cand0

        # h = 1..horizon_max (Forecast)
        fc_res = generate_price_forecast(
            historical_records=[
                {
                    "price_date": r.price_date.isoformat(),
                    "modal_price": r.modal_price,
                    "arrival_quantity": r.arrival_quantity,
                }
                for r in hist_rows
            ],
            crop_id=crop.id,
            mandi_id=m.id,
            horizon_days=horizon_max,
        )

        if fc_res.get("can_forecast") and fc_res.get("forecasts"):
            for idx, fc in enumerate(fc_res["forecasts"]):
                h = idx + 1
                wh = weather_penalty_fn(m, h) if weather_penalty_fn else {"penalty_per_quintal": 0.0, "risk_level": "Unavailable", "summary": None}
                neth = compute_horizon_net(
                    quantity=quantity_quintals,
                    price_per_quintal=float(fc["predicted_price"]),
                    transport_per_quintal=float(transport_qtl),
                    other_per_quintal=float(other_qtl),
                    storage_cost_per_quintal_per_day=storage_cost_per_quintal_per_day,
                    spoilage_rate_per_day=spoilage_rate_per_day,
                    hold_days=h,
                    weather_penalty_per_quintal=float(wh.get("penalty_per_quintal", 0.0)),
                )
                candh = {
                    "mandi_id": m.id,
                    "mandi_name": m.name,
                    "mandi_name_ta": m.name_ta,
                    "district": m.district,
                    "distance_km": dist_km,
                    "hold_days": h,
                    "target_date": fc["target_date"],
                    "price_per_quintal": round(float(fc["predicted_price"]), 2),
                    "transport_per_quintal": round(float(transport_qtl), 2),
                    "other_per_quintal": round(float(other_qtl), 2),
                    "latest_price_date": latest.price_date.isoformat(),
                    "source": latest.source,
                    "data_category": latest.data_category,
                    "verification_status": latest.verification_status,
                    "model_name": fc_res["model_name"],
                    "mae_score": fc_res["mae_score"],
                    "observations": fc_res["observations"],
                    "weather_risk": wh.get("risk_level", "Unavailable"),
                    "weather_summary": wh.get("summary"),
                    **neth,
                }
                hold_candidates.append(candh)
                if best_by_day[h] is None or candh["total_net_return"] > best_by_day[h]["total_net_return"]:
                    best_by_day[h] = candh

    if not sell_now_candidates:
        return {
            "has_recommendation": False,
            "verdict": "SELL_NOW",
            "verdict_label": "Insufficient market data nearby",
            "verdict_label_ta": "அருகிலுள்ள சந்தை தரவு போதவில்லை",
            "warning": "No recent verified market prices found within your distance limit.",
            "is_estimate": True,
            "crop": {"id": crop.id, "name": crop.name, "name_ta": crop.name_ta, "variety": crop.variety},
            "timeline": [],
            "reasons": ["No nearby mandis have verified prices within the last 30 days."],
            "reasons_ta": ["கடந்த 30 நாட்களில் அருகிலுள்ள சந்தைகளில் சரிபார்க்கப்பட்ட விலைகள் இல்லை."],
        }

    best_sell_now = max(sell_now_candidates, key=lambda x: x["total_net_return"])
    best_hold = max(hold_candidates, key=lambda x: x["total_net_return"]) if hold_candidates else None

    decision = evaluate_sell_or_hold_decision(
        best_sell_now=best_sell_now,
        best_hold=best_hold,
        quantity=quantity_quintals,
        min_uplift_pct=min_uplift_pct,
        min_uplift_per_quintal=min_uplift_per_quintal,
    )

    chosen = decision["chosen"]
    verdict = decision["verdict"]
    hold_days = decision["hold_days"]
    uplift = decision["uplift_vs_sell_now"]
    insufficient_hold = decision["insufficient_hold_data"]

    # Honest confidence level from model & error
    if insufficient_hold:
        confidence = "Low"
    else:
        ref_cand = best_hold or chosen
        mae = float(ref_cand.get("mae_score") or 0.0)
        base_p = float(best_sell_now["price_per_quintal"] or 1.0)
        mae_pct = mae / base_p
        obs = int(ref_cand.get("observations") or 0)
        if obs >= 35 and "RandomForest" in str(ref_cand.get("model_name", "")) and mae_pct <= 0.05:
            confidence = "High"
        elif obs >= 10 and mae_pct <= 0.12:
            confidence = "Medium"
        else:
            confidence = "Low"

    # Build plain-language reasons (EN + TA)
    reasons: List[str] = []
    reasons_ta: List[str] = []

    spoil_pct = round(spoilage_rate_per_day * 100.0, 2)
    reasons.append(
        f"{crop.name} post-harvest spoilage assumption is {spoil_pct}%/day (max hold {horizon_max} days; {shelf_life_notes})."
    )
    reasons_ta.append(
        f"{crop.name_ta or crop.name} அறுவடைக்குப் பிந்தைய சேதார மதிப்பீடு நாளொன்றுக்கு {spoil_pct}% (அதிகபட்சம் {horizon_max} நாட்கள்)."
    )

    if insufficient_hold:
        reasons.append("Insufficient data for a reliable hold recommendation.")
        reasons_ta.append("நம்பகமான சேமிப்பு கணிப்புக்கு போதிய பழைய விலை தரவு இல்லை.")
        verdict_label = f"Sell now at {chosen['mandi_name']}"
        verdict_label_ta = f"{chosen['mandi_name_ta'] or chosen['mandi_name']}-ல் உடனே விற்கவும்"
    elif verdict == "HOLD":
        pct_change = (
            ((chosen["price_per_quintal"] - best_sell_now["price_per_quintal"]) / best_sell_now["price_per_quintal"]) * 100.0
            if best_sell_now["price_per_quintal"] > 0
            else 0.0
        )
        reasons.append(
            f"Forecast indicates price change of {pct_change:+.1f}% over {hold_days} day(s) at {chosen['mandi_name']} using {chosen['model_name']}."
        )
        reasons.append(
            f"After storage (₹{chosen['storage_cost_per_quintal']}/qtl) & spoilage (₹{chosen['spoilage_loss_per_quintal']}/qtl), holding adds an estimated ₹{uplift:,.0f} above selling today."
        )
        reasons_ta.append(
            f"{chosen['mandi_name_ta'] or chosen['mandi_name']} சந்தையில் {hold_days} நாட்களில் விலை {pct_change:+.1f}% மாறும் என கணிக்கப்பட்டுள்ளது."
        )
        reasons_ta.append(
            f"சேமிப்பு மற்றும் சேதாரச் செலவுகளுக்குப் பிறகும் இன்று விற்பதை விட கூடுதலாக ₹{uplift:,.0f} நிகர லாபம் கிடைக்க வாய்ப்புள்ளது."
        )
        verdict_label = f"Hold {hold_days} day{'s' if hold_days > 1 else ''}, then sell at {chosen['mandi_name']}"
        verdict_label_ta = f"{hold_days} நாள் காத்திருந்து {chosen['mandi_name_ta'] or chosen['mandi_name']}-ல் விற்கவும்"
    else:
        reasons.append(
            f"Selling now at {best_sell_now['mandi_name']} yields ₹{best_sell_now['total_net_return']:,.0f} estimated net after ₹{best_sell_now['transport_per_quintal']}/qtl transport."
        )
        if best_hold:
            reasons.append(
                f"Best hold option ({best_hold['hold_days']}d at {best_hold['mandi_name']}) gives ₹{uplift:+,.0f} vs today, below the safety threshold (₹{decision['threshold_required']:,.0f}) once spoilage & storage are counted."
            )
        reasons_ta.append(
            f"{best_sell_now['mandi_name_ta'] or best_sell_now['mandi_name']}-ல் இன்று விற்பது ₹{best_sell_now['total_net_return']:,.0f} நிகர வருமானம் தரும் (சேதார அபாயத்தை தவிர்க்கலாம்)."
        )
        verdict_label = f"Sell now at {best_sell_now['mandi_name']}"
        verdict_label_ta = f"{best_sell_now['mandi_name_ta'] or best_sell_now['mandi_name']}-ல் உடனே விற்கவும்"

    if chosen.get("weather_summary"):
        reasons.append(chosen["weather_summary"])

    timeline = []
    for h in range(0, horizon_max + 1):
        c = best_by_day[h]
        if c:
            timeline.append(
                {
                    "day": h,
                    "label": "Today" if h == 0 else f"Day +{h}",
                    "available": True,
                    "mandi_name": c["mandi_name"],
                    "predicted_price": c["price_per_quintal"],
                    "estimated_net_return": c["total_net_return"],
                    "spoilage_loss": round(c["spoilage_loss_per_quintal"] * quantity_quintals, 2),
                    "storage_cost": round(c["storage_cost_per_quintal"] * quantity_quintals, 2),
                    "weather_risk": c["weather_risk"],
                }
            )
        else:
            timeline.append(
                {
                    "day": h,
                    "label": f"Day +{h}",
                    "available": False,
                    "mandi_name": None,
                    "predicted_price": None,
                    "estimated_net_return": None,
                }
            )

    days_old = (today - date.fromisoformat(chosen["latest_price_date"])).days
    freshness = "Today" if days_old == 0 else f"{days_old} day(s) ago"

    return {
        "has_recommendation": True,
        "is_estimate": True,
        "verdict": verdict,
        "verdict_label": verdict_label,
        "verdict_label_ta": verdict_label_ta,
        "hold_days": hold_days,
        "best_mandi": {
            "id": chosen["mandi_id"],
            "name": chosen["mandi_name"],
            "name_ta": chosen["mandi_name_ta"],
            "district": chosen["district"],
            "distance_km": chosen["distance_km"],
            "weather_risk": chosen.get("weather_risk", "Unavailable"),
        },
        "expected_net_return": chosen["total_net_return"],
        "net_per_quintal": chosen["net_per_quintal"],
        "best_sell_now_net": best_sell_now["total_net_return"],
        "best_sell_now_mandi": best_sell_now["mandi_name"],
        "uplift_vs_sell_now": uplift,
        "confidence": confidence,
        "insufficient_data": insufficient_hold,
        "warning": "Insufficient data for a reliable hold recommendation." if insufficient_hold else None,
        "crop": {
            "id": crop.id,
            "name": crop.name,
            "name_ta": crop.name_ta,
            "variety": crop.variety,
            "shelf_life_days": shelf_life_days,
            "spoilage_rate_per_day": spoilage_rate_per_day,
            "shelf_life_notes": shelf_life_notes,
        },
        "quantity_quintals": quantity_quintals,
        "data_freshness": freshness,
        "latest_price_date": chosen["latest_price_date"],
        "data_category": chosen["data_category"],
        "verification_status": chosen["verification_status"],
        "source": chosen["source"],
        "model_name": chosen["model_name"],
        "reasons": reasons,
        "reasons_ta": reasons_ta,
        "timeline": timeline,
    }
