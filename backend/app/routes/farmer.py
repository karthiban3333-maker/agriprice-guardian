from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, asc

from app.core.security import require_farmer
from app.database import get_db
from app.models.models import (
    Profile,
    FarmerCrop,
    Crop,
    CropShelfLife,
    Mandi,
    MarketPrice,
    PriceAlert,
    Notification,
)
from app.services.advisor import compute_horizon_net, evaluate_sell_or_hold_decision
from app.services.geo import haversine_km, estimate_default_transport_cost
from ml.predict import generate_price_forecast

router = APIRouter(prefix="/api/farmer", tags=["Farmer Dashboard"])


def _quick_crop_advice(db: Session, crop: Crop, best_market: dict, est_transport: float) -> dict:
    """Compute a concise Sell-vs-Hold summary using existing forecast & advisor helpers."""
    try:
        shelf = db.query(CropShelfLife).filter(CropShelfLife.crop_id == crop.id).first()
        shelf_days = max(1, min(int(shelf.shelf_life_days) if shelf else 5, 5))
        spoilage_rate = float(shelf.spoilage_rate_per_day) if shelf else 0.03

        hist_rows = (
            db.query(MarketPrice)
            .filter(
                MarketPrice.crop_id == crop.id,
                MarketPrice.mandi_id == best_market["mandi_id"],
                MarketPrice.verification_status == "verified",
            )
            .order_by(asc(MarketPrice.price_date))
            .all()
        )
        if len(hist_rows) < 5:
            return {
                "advice_action": None,
                "advice_hold_days": 0,
                "advice_uplift_per_kg": 0,
                "advice_text_ta": None,
                "advice_text_en": None,
            }

        qty_qtl = 5.0
        net0 = compute_horizon_net(
            quantity=qty_qtl,
            price_per_quintal=float(best_market["modal_price"]),
            transport_per_quintal=est_transport,
            other_per_quintal=25.0,
            storage_cost_per_quintal_per_day=5.0,
            spoilage_rate_per_day=spoilage_rate,
            hold_days=0,
        )
        sell_now = {"hold_days": 0, **net0}
        fc_res = generate_price_forecast(
            historical_records=[
                {
                    "price_date": r.price_date.isoformat(),
                    "modal_price": r.modal_price,
                    "arrival_quantity": r.arrival_quantity,
                }
                for r in hist_rows[-30:]
            ],
            crop_id=crop.id,
            mandi_id=best_market["mandi_id"],
            horizon_days=shelf_days,
        )
        if not fc_res.get("can_forecast") or not fc_res.get("forecasts"):
            return {
                "advice_action": None,
                "advice_hold_days": 0,
                "advice_uplift_per_kg": 0,
                "advice_text_ta": None,
                "advice_text_en": None,
            }
        best_hold = None
        for idx, fc in enumerate(fc_res["forecasts"]):
                h = idx + 1
                neth = compute_horizon_net(
                    quantity=qty_qtl,
                    price_per_quintal=float(fc["predicted_price"]),
                    transport_per_quintal=est_transport,
                    other_per_quintal=25.0,
                    storage_cost_per_quintal_per_day=5.0,
                    spoilage_rate_per_day=spoilage_rate,
                    hold_days=h,
                )
                cand = {"hold_days": h, **neth}
                if best_hold is None or cand["total_net_return"] > best_hold["total_net_return"]:
                    best_hold = cand

        decision = evaluate_sell_or_hold_decision(sell_now, best_hold, qty_qtl)
        if decision["verdict"] == "HOLD" and decision["hold_days"] > 0:
            uplift_per_qtl = float(decision.get("uplift_vs_sell_now", 0.0)) / qty_qtl
            uplift_kg = int(round(uplift_per_qtl / 100.0))
            days = int(decision["hold_days"])
            if uplift_kg >= 1:
                return {
                    "advice_action": "HOLD",
                    "advice_hold_days": days,
                    "advice_uplift_per_kg": uplift_kg,
                    "advice_text_ta": f"{days} நாள் காத்திருங்கள்: +₹{uplift_kg}/கிலோ",
                    "advice_text_en": f"Hold {days} days: +₹{uplift_kg}/kg",
                }
        return {
            "advice_action": "SELL_NOW",
            "advice_hold_days": 0,
            "advice_uplift_per_kg": 0,
            "advice_text_ta": "இன்றே விற்கவும்",
            "advice_text_en": "Sell today",
        }
    except Exception:
        return {
            "advice_action": None,
            "advice_hold_days": 0,
            "advice_uplift_per_kg": 0,
            "advice_text_ta": None,
            "advice_text_en": None,
        }


def _build_crop_price_cards(db: Session, lat: float, lng: float, crop_pairs):
    active_mandis = db.query(Mandi).filter(Mandi.is_active.is_(True)).all()
    nearby_mandis = []
    for m in active_mandis:
        dist = haversine_km(lat, lng, m.latitude, m.longitude)
        if dist <= 120.0:
            nearby_mandis.append((m, dist))
    nearby_mandis.sort(key=lambda x: x[1])

    selected_crops_data = []
    latest_crop_prices = []
    opportunity_cards = []
    best_overall_market = None

    for fc_id, expected_qty, crop in crop_pairs:
        if fc_id:
            selected_crops_data.append(
                {
                    "farmer_crop_id": fc_id,
                    "crop_id": crop.id,
                    "name": crop.name,
                    "name_ta": crop.name_ta,
                    "variety": crop.variety,
                    "expected_quantity": expected_qty,
                }
            )

        crop_markets = []
        for m, dist in nearby_mandis:
            latest_mp = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == crop.id,
                    MarketPrice.mandi_id == m.id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(desc(MarketPrice.price_date))
                .first()
            )
            if not latest_mp:
                continue

            est_transport = estimate_default_transport_cost(dist)
            est_other = 25.0
            net_per_qtl = round(latest_mp.modal_price - est_transport - est_other, 2)
            net_total = round(net_per_qtl * expected_qty, 2)

            crop_markets.append(
                {
                    "crop_id": crop.id,
                    "crop_name": crop.name,
                    "crop_name_ta": crop.name_ta,
                    "mandi_id": m.id,
                    "mandi_name": m.name,
                    "mandi_name_ta": m.name_ta,
                    "district": m.district,
                    "distance_km": dist,
                    "modal_price": latest_mp.modal_price,
                    "price_per_kg": round(float(latest_mp.modal_price) / 100.0, 2),
                    "price_date": latest_mp.price_date.isoformat(),
                    "source": latest_mp.source,
                    "net_per_quintal": net_per_qtl,
                    "estimated_net_return": net_total,
                    "expected_quantity": expected_qty,
                    "_est_transport": est_transport,
                }
            )

        if crop_markets:
            crop_markets.sort(key=lambda x: x["estimated_net_return"], reverse=True)
            best_for_crop = dict(crop_markets[0])
            est_tr = best_for_crop.pop("_est_transport", 50.0)
            best_for_crop.update(_quick_crop_advice(db, crop, best_for_crop, est_tr))
            latest_crop_prices.append(best_for_crop)
            opportunity_cards.append(
                {
                    "crop_name": crop.name,
                    "crop_name_ta": crop.name_ta,
                    "best_mandi": best_for_crop["mandi_name"],
                    "modal_price": best_for_crop["modal_price"],
                    "net_per_quintal": best_for_crop["net_per_quintal"],
                    "estimated_net_return": best_for_crop["estimated_net_return"],
                    "distance_km": best_for_crop["distance_km"],
                    "price_date": best_for_crop["price_date"],
                    "source": best_for_crop["source"],
                }
            )
            if best_overall_market is None or best_for_crop["estimated_net_return"] > best_overall_market["estimated_net_return"]:
                best_overall_market = best_for_crop

    return nearby_mandis, selected_crops_data, latest_crop_prices, opportunity_cards, best_overall_market


@router.get("/public-prices")
def get_public_overview_prices(
    lat: float = Query(11.0168),
    lng: float = Query(76.9558),
    db: Session = Depends(get_db),
):
    """Public unauthenticated prices endpoint (no personal data) for instant guest viewing."""
    default_crops = db.query(Crop).filter(Crop.is_active.is_(True)).order_by(Crop.name.asc()).limit(6).all()
    crop_pairs = [(None, 5.0, crop) for crop in default_crops]
    _, _, latest_crop_prices, _, _ = _build_crop_price_cards(db, lat, lng, crop_pairs)
    return {"latest_crop_prices": latest_crop_prices}


@router.get("/overview")
def get_farmer_overview(
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    lat = current_user.latitude or 11.0168
    lng = current_user.longitude or 76.9558

    farmer_crops = (
        db.query(FarmerCrop, Crop)
        .join(Crop, FarmerCrop.crop_id == Crop.id)
        .filter(FarmerCrop.user_id == current_user.id)
        .all()
    )

    if farmer_crops:
        crop_pairs = [(fc.id, fc.expected_quantity, crop) for fc, crop in farmer_crops]
    else:
        default_crops = db.query(Crop).filter(Crop.is_active.is_(True)).order_by(Crop.name.asc()).limit(6).all()
        crop_pairs = [(None, 5.0, crop) for crop in default_crops]

    nearby_mandis, selected_crops_data, latest_crop_prices, opportunity_cards, best_overall_market = (
        _build_crop_price_cards(db, lat, lng, crop_pairs)
    )

    # Historical price chart for the farmer's primary crop (last 21 days averaged or best mandi)
    chart_crop = farmer_crops[0][1] if farmer_crops else db.query(Crop).filter(Crop.is_active.is_(True)).first()
    historical_chart = []
    if chart_crop:
        chart_mandi_id = best_overall_market["mandi_id"] if best_overall_market else (nearby_mandis[0][0].id if nearby_mandis else None)
        if chart_mandi_id:
            hist_rows = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == chart_crop.id,
                    MarketPrice.mandi_id == chart_mandi_id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(asc(MarketPrice.price_date))
                .all()
            )[-21:]
            historical_chart = [
                {
                    "date": r.price_date.isoformat(),
                    "modal_price": r.modal_price,
                    "min_price": r.min_price,
                    "max_price": r.max_price,
                }
                for r in hist_rows
            ]

    active_alerts_count = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == current_user.id, PriceAlert.is_active.is_(True))
        .count()
    )

    recent_notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(desc(Notification.created_at))
        .limit(5)
        .all()
    )

    unread_notifications_count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.status == "unread")
        .count()
    )

    # Map markers for overview map
    map_markers = []
    primary_crop_id = chart_crop.id if chart_crop else None
    for m, dist in nearby_mandis[:8]:
        mp = None
        if primary_crop_id:
            mp = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == primary_crop_id,
                    MarketPrice.mandi_id == m.id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(desc(MarketPrice.price_date))
                .first()
            )
        is_best = best_overall_market and best_overall_market["mandi_id"] == m.id
        map_markers.append(
            {
                "id": m.id,
                "name": m.name,
                "district": m.district,
                "latitude": m.latitude,
                "longitude": m.longitude,
                "distance_km": dist,
                "modal_price": mp.modal_price if mp else None,
                "is_best": bool(is_best),
            }
        )

    return {
        "farmer": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "district": current_user.district,
            "village": current_user.village,
            "latitude": lat,
            "longitude": lng,
            "preferred_language": current_user.preferred_language,
        },
        "selected_crops": selected_crops_data,
        "latest_crop_prices": latest_crop_prices,
        "best_net_return_market": best_overall_market,
        "nearby_mandis_count": len(nearby_mandis),
        "active_alerts_count": active_alerts_count,
        "unread_notifications_count": unread_notifications_count,
        "recent_notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "crop_name": n.crop_name,
                "mandi_name": n.mandi_name,
                "triggered_price": n.triggered_price,
                "status": n.status,
                "created_at": n.created_at.isoformat(),
            }
            for n in recent_notifications
        ],
        "chart_crop_name": chart_crop.name if chart_crop else None,
        "historical_chart": historical_chart,
        "nearby_map_markers": map_markers,
        "opportunity_cards": opportunity_cards,
    }
