from datetime import date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, asc

from app.database import get_db
from app.models.models import MarketPrice, Crop, Mandi, ReferencePrice
from app.schemas.schemas import MarketPriceOut
from app.services.geo import haversine_km, estimate_default_transport_cost

router = APIRouter(prefix="/api/prices", tags=["Market Prices"])


def _to_price_out(mp: MarketPrice, crop: Crop, mandi: Mandi) -> MarketPriceOut:
    return MarketPriceOut(
        id=mp.id,
        crop_id=mp.crop_id,
        mandi_id=mp.mandi_id,
        crop_name=crop.name,
        crop_name_ta=crop.name_ta,
        mandi_name=mandi.name,
        mandi_name_ta=mandi.name_ta,
        district=mandi.district,
        state=mandi.state,
        variety=mp.variety,
        min_price=mp.min_price,
        max_price=mp.max_price,
        modal_price=mp.modal_price,
        arrival_quantity=mp.arrival_quantity,
        price_date=mp.price_date,
        source=mp.source,
        source_record_id=mp.source_record_id,
        data_category=mp.data_category,
        fetched_at=mp.fetched_at,
        verification_status=mp.verification_status,
        audit_note=mp.audit_note,
    )


@router.get("/latest", response_model=List[MarketPriceOut])
def get_latest_prices(
    search: Optional[str] = None,
    crop_id: Optional[str] = None,
    district: Optional[str] = None,
    mandi_id: Optional[str] = None,
    from_date: Optional[date] = None,
    to_date: Optional[date] = None,
    sort_by: str = Query("date", pattern="^(date|price)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    q = (
        db.query(MarketPrice, Crop, Mandi)
        .join(Crop, MarketPrice.crop_id == Crop.id)
        .join(Mandi, MarketPrice.mandi_id == Mandi.id)
        .filter(MarketPrice.verification_status == "verified")
    )

    if crop_id:
        q = q.filter(MarketPrice.crop_id == crop_id)
    if mandi_id:
        q = q.filter(MarketPrice.mandi_id == mandi_id)
    if district:
        q = q.filter(Mandi.district.ilike(f"%{district}%"))
    if from_date:
        q = q.filter(MarketPrice.price_date >= from_date)
    if to_date:
        q = q.filter(MarketPrice.price_date <= to_date)
    if search:
        s = f"%{search.strip()}%"
        q = q.filter(
            Crop.name.ilike(s)
            | Mandi.name.ilike(s)
            | Mandi.district.ilike(s)
            | MarketPrice.variety.ilike(s)
        )

    order_col = MarketPrice.modal_price if sort_by == "price" else MarketPrice.price_date
    q = q.order_by(asc(order_col) if sort_order == "asc" else desc(order_col), desc(MarketPrice.fetched_at))

    rows = q.limit(limit).all()
    return [_to_price_out(mp, crop, mandi) for mp, crop, mandi in rows]


@router.get("/history")
def get_price_history(
    crop_id: str,
    mandi_id: Optional[str] = None,
    days: int = Query(45, ge=5, le=365),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")

    q = (
        db.query(MarketPrice, Mandi)
        .join(Mandi, MarketPrice.mandi_id == Mandi.id)
        .filter(MarketPrice.crop_id == crop_id, MarketPrice.verification_status == "verified")
    )
    if mandi_id:
        q = q.filter(MarketPrice.mandi_id == mandi_id)

    rows = q.order_by(asc(MarketPrice.price_date)).all()
    if not rows:
        return {"crop": crop.name, "history": []}

    # Keep latest `days` distinct dates
    dates = sorted({mp.price_date for mp, _ in rows})[-days:]
    min_dt = dates[0]

    history = [
        {
            "id": mp.id,
            "price_date": mp.price_date.isoformat(),
            "mandi_id": m.id,
            "mandi_name": m.name,
            "district": m.district,
            "min_price": mp.min_price,
            "max_price": mp.max_price,
            "modal_price": mp.modal_price,
            "arrival_quantity": mp.arrival_quantity,
            "source": mp.source,
            "data_category": mp.data_category,
        }
        for mp, m in rows
        if mp.price_date >= min_dt
    ]
    return {"crop": crop.name, "history": history}


@router.get("/compare")
def compare_mandi_prices(
    crop_id: str,
    mandi_ids: Optional[str] = Query(None, description="Comma-separated mandi IDs"),
    quantity: float = Query(10.0, gt=0.0, le=100000.0),
    variety: Optional[str] = None,
    farmer_lat: float = Query(11.0168),
    farmer_lng: float = Query(76.9558),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")

    q = db.query(Mandi).filter(Mandi.is_active.is_(True))
    if mandi_ids:
        id_list = [x.strip() for x in mandi_ids.split(",") if x.strip()]
        if id_list:
            q = q.filter(Mandi.id.in_(id_list))
    mandis = q.all()

    comparisons = []
    for m in mandis:
        pq = db.query(MarketPrice).filter(
            MarketPrice.crop_id == crop_id,
            MarketPrice.mandi_id == m.id,
            MarketPrice.verification_status == "verified",
        )
        if variety:
            pq = pq.filter(MarketPrice.variety.ilike(f"%{variety}%"))

        recent_two = pq.order_by(desc(MarketPrice.price_date)).limit(7).all()
        if not recent_two:
            continue

        latest = recent_two[0]
        prev = recent_two[1] if len(recent_two) > 1 else None
        price_change = round(latest.modal_price - prev.modal_price, 2) if prev else 0.0
        price_change_pct = (
            round(((latest.modal_price - prev.modal_price) / prev.modal_price) * 100.0, 2)
            if prev and prev.modal_price > 0
            else 0.0
        )

        dist_km = haversine_km(farmer_lat, farmer_lng, m.latitude, m.longitude)
        est_transport = estimate_default_transport_cost(dist_km)
        est_other = 25.0
        total_expenses = round((est_transport + est_other) * quantity, 2)
        gross_value = round(latest.modal_price * quantity, 2)
        net_return_per_qtl = round(latest.modal_price - est_transport - est_other, 2)
        est_net_return = round(net_return_per_qtl * quantity, 2)

        comparisons.append(
            {
                "mandi_id": m.id,
                "mandi_name": m.name,
                "mandi_name_ta": m.name_ta,
                "district": m.district,
                "state": m.state,
                "latitude": m.latitude,
                "longitude": m.longitude,
                "contact_phone": m.contact_phone,
                "market_type": m.market_type,
                "variety": latest.variety,
                "price_date": latest.price_date.isoformat(),
                "source": latest.source,
                "data_category": latest.data_category,
                "modal_price": latest.modal_price,
                "min_price": latest.min_price,
                "max_price": latest.max_price,
                "price_change": price_change,
                "price_change_percent": price_change_pct,
                "straight_line_distance_km": dist_km,
                "transport_cost_per_quintal": est_transport,
                "other_cost_per_quintal": est_other,
                "estimated_expenses": total_expenses,
                "gross_selling_value": gross_value,
                "net_return_per_quintal": net_return_per_qtl,
                "estimated_net_return": est_net_return,
                "history_7d": [
                    {"date": r.price_date.isoformat(), "modal_price": r.modal_price}
                    for r in reversed(recent_two)
                ],
            }
        )

    # Rank strictly by estimated net return (NOT just highest modal price)
    comparisons.sort(key=lambda x: x["estimated_net_return"], reverse=True)
    highest_modal = max((c["modal_price"] for c in comparisons), default=0.0)
    for idx, c in enumerate(comparisons):
        c["rank_by_net_return"] = idx + 1
        c["is_best_net_return"] = idx == 0
        c["is_highest_modal_price"] = c["modal_price"] == highest_modal
        c["diff_from_best_net_return"] = round(c["estimated_net_return"] - comparisons[0]["estimated_net_return"], 2)

    return {
        "crop": {"id": crop.id, "name": crop.name, "variety": crop.variety},
        "quantity_quintals": quantity,
        "ranking_basis": "Ranked by Estimated Net Return (INR) = Quantity × (Modal Price − Estimated Transport − Other Expenses)",
        "markets": comparisons,
    }


@router.get("/fair-meter")
def get_fair_price_meter(
    crop_id: str,
    mandi_id: Optional[str] = None,
    days: int = Query(30, ge=7, le=180),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")

    cutoff = date.today() - timedelta(days=days)
    q = db.query(MarketPrice).filter(
        MarketPrice.crop_id == crop_id,
        MarketPrice.verification_status == "verified",
        MarketPrice.price_date >= cutoff,
    )
    if mandi_id:
        q = q.filter(MarketPrice.mandi_id == mandi_id)

    rows = q.order_by(desc(MarketPrice.price_date)).all()

    ref_row = (
        db.query(ReferencePrice)
        .filter(ReferencePrice.crop_id == crop_id)
        .order_by(desc(ReferencePrice.effective_from), desc(ReferencePrice.created_at))
        .first()
    )
    reference_price = (
        {
            "id": ref_row.id,
            "reference_type": ref_row.reference_type,
            "price_inr_per_quintal": ref_row.price_inr_per_quintal,
            "source_name": ref_row.source_name,
            "source_url": ref_row.source_url,
            "effective_from": ref_row.effective_from.isoformat(),
        }
        if ref_row
        else None
    )

    if len(rows) < 5:
        return {
            "crop": {"id": crop.id, "name": crop.name, "name_ta": crop.name_ta},
            "has_enough_data": False,
            "status": "Insufficient data",
            "message": f"Only {len(rows)} verified record(s) in the last {days} days; at least 5 records are required.",
            "period_days": days,
            "observations_count": len(rows),
            "current_price": rows[0].modal_price if rows else None,
            "recent_avg_price": None,
            "pct_vs_avg": None,
            "reference_price": reference_price,
        }

    current_price = float(rows[0].modal_price)
    recent_avg = sum(float(r.modal_price) for r in rows) / len(rows)
    pct_vs_avg = ((current_price - recent_avg) / recent_avg) * 100.0 if recent_avg > 0 else 0.0

    if pct_vs_avg >= 4.0:
        status_label = "Above recent average"
    elif pct_vs_avg <= -4.0:
        status_label = "Below recent average"
    else:
        status_label = "Near recent average"

    return {
        "crop": {"id": crop.id, "name": crop.name, "name_ta": crop.name_ta},
        "has_enough_data": True,
        "status": status_label,
        "message": f"Latest modal ₹{current_price:,.0f}/qtl is {pct_vs_avg:+.1f}% vs {days}-day average ₹{recent_avg:,.0f}/qtl ({len(rows)} records).",
        "period_days": days,
        "observations_count": len(rows),
        "latest_date": rows[0].price_date.isoformat(),
        "source": rows[0].source,
        "data_category": rows[0].data_category,
        "current_price": round(current_price, 2),
        "recent_avg_price": round(recent_avg, 2),
        "min_observed": round(min(float(r.modal_price) for r in rows), 2),
        "max_observed": round(max(float(r.modal_price) for r in rows), 2),
        "pct_vs_avg": round(pct_vs_avg, 2),
        "reference_price": reference_price,
    }
