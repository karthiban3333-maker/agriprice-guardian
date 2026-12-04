from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.security import get_current_user, require_farmer
from app.database import get_db
from app.models.models import Crop, Mandi, MarketPrice, Profile, TransportCost
from app.schemas.schemas import ProfitCalculateRequest
from app.services.geo import haversine_km, estimate_default_transport_cost

router = APIRouter(prefix="/api/profit", tags=["Profit Optimization"])


@router.post("/calculate")
def calculate_profit(
    payload: ProfitCalculateRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")

    qty = float(payload.quantity_quintals)
    f_lat = payload.farmer_lat if payload.farmer_lat is not None else (current_user.latitude or 11.0168)
    f_lng = payload.farmer_lng if payload.farmer_lng is not None else (current_user.longitude or 76.9558)

    # Single selected mandi calculation
    primary_result = None
    if payload.mandi_id:
        mandi = db.query(Mandi).filter(Mandi.id == payload.mandi_id).first()
        if not mandi:
            raise HTTPException(status_code=404, detail="Selected mandi not found.")

        latest = (
            db.query(MarketPrice)
            .filter(
                MarketPrice.crop_id == crop.id,
                MarketPrice.mandi_id == mandi.id,
                MarketPrice.verification_status == "verified",
            )
            .order_by(desc(MarketPrice.price_date))
            .first()
        )
        modal_price = (
            float(payload.modal_price_override)
            if payload.modal_price_override is not None
            else (float(latest.modal_price) if latest else 0.0)
        )
        t_cost = float(payload.transport_cost_per_quintal)
        o_cost = float(payload.other_cost_per_quintal)

        gross_val = round(qty * modal_price, 2)
        total_transport = round(qty * t_cost, 2)
        total_other = round(qty * o_cost, 2)
        net_per_qtl = round(modal_price - t_cost - o_cost, 2)
        net_return = round(qty * net_per_qtl, 2)

        primary_result = {
            "mandi_id": mandi.id,
            "mandi_name": mandi.name,
            "district": mandi.district,
            "quantity_quintals": qty,
            "modal_price": round(modal_price, 2),
            "price_date": latest.price_date.isoformat() if latest else None,
            "source": latest.source if latest else "Manual Override",
            "transport_cost_per_quintal": round(t_cost, 2),
            "other_expenses_per_quintal": round(o_cost, 2),
            "gross_selling_value": gross_val,
            "transportation_expense": total_transport,
            "other_expenses": total_other,
            "estimated_net_return": net_return,
            "net_return_per_quintal": net_per_qtl,
            "is_estimate": True,
            "formula": "Net Return = Quantity × (Modal Price − Transportation Cost − Other Expenses)",
        }

    # Multi-market comparison across active mandis (or requested compare_mandis)
    custom_costs = {
        tc.mandi_id: tc
        for tc in db.query(TransportCost).filter(TransportCost.user_id == current_user.id).all()
    }
    override_map = {item.mandi_id: item for item in (payload.compare_mandis or [])}

    mandis = db.query(Mandi).filter(Mandi.is_active.is_(True)).all()
    market_rankings = []
    for m in mandis:
        latest = (
            db.query(MarketPrice)
            .filter(
                MarketPrice.crop_id == crop.id,
                MarketPrice.mandi_id == m.id,
                MarketPrice.verification_status == "verified",
            )
            .order_by(desc(MarketPrice.price_date))
            .first()
        )
        if not latest:
            continue

        dist_km = haversine_km(f_lat, f_lng, m.latitude, m.longitude)
        if m.id in override_map:
            t_qtl = override_map[m.id].transport_cost_per_quintal
            o_qtl = override_map[m.id].other_cost_per_quintal
        elif payload.mandi_id == m.id:
            t_qtl = float(payload.transport_cost_per_quintal)
            o_qtl = float(payload.other_cost_per_quintal)
        elif m.id in custom_costs:
            t_qtl = custom_costs[m.id].transport_cost_per_quintal
            o_qtl = custom_costs[m.id].other_cost_per_quintal
        else:
            t_qtl = estimate_default_transport_cost(dist_km)
            o_qtl = float(payload.other_cost_per_quintal or 25.0)

        m_price = (
            float(payload.modal_price_override)
            if (payload.mandi_id == m.id and payload.modal_price_override is not None)
            else float(latest.modal_price)
        )
        gross = round(qty * m_price, 2)
        t_exp = round(qty * t_qtl, 2)
        o_exp = round(qty * o_qtl, 2)
        net_qtl = round(m_price - t_qtl - o_qtl, 2)
        net_total = round(qty * net_qtl, 2)

        market_rankings.append(
            {
                "mandi_id": m.id,
                "mandi_name": m.name,
                "district": m.district,
                "straight_line_distance_km": dist_km,
                "modal_price": round(m_price, 2),
                "price_date": latest.price_date.isoformat(),
                "source": latest.source,
                "transport_cost_per_quintal": round(t_qtl, 2),
                "other_cost_per_quintal": round(o_qtl, 2),
                "gross_selling_value": gross,
                "transportation_expense": t_exp,
                "other_expenses": o_exp,
                "net_return_per_quintal": net_qtl,
                "estimated_net_return": net_total,
            }
        )

    market_rankings.sort(key=lambda x: x["estimated_net_return"], reverse=True)

    return {
        "is_estimate": True,
        "disclaimer": "All net return figures are estimates using reported modal prices and estimated/user-entered expenses.",
        "crop": {"id": crop.id, "name": crop.name},
        "primary_calculation": primary_result,
        "ranked_markets": market_rankings,
    }


@router.get("/transport-costs")
def get_transport_costs(
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    rows = db.query(TransportCost).filter(TransportCost.user_id == current_user.id).all()
    return [
        {
            "id": r.id,
            "mandi_id": r.mandi_id,
            "transport_cost_per_quintal": r.transport_cost_per_quintal,
            "other_cost_per_quintal": r.other_cost_per_quintal,
            "updated_at": r.updated_at,
        }
        for r in rows
    ]


@router.post("/transport-costs")
def save_transport_cost(
    mandi_id: str,
    transport_cost_per_quintal: float,
    other_cost_per_quintal: float = 0.0,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(TransportCost)
        .filter(TransportCost.user_id == current_user.id, TransportCost.mandi_id == mandi_id)
        .first()
    )
    if existing:
        existing.transport_cost_per_quintal = max(0.0, transport_cost_per_quintal)
        existing.other_cost_per_quintal = max(0.0, other_cost_per_quintal)
        existing.updated_at = datetime.utcnow()
    else:
        existing = TransportCost(
            user_id=current_user.id,
            mandi_id=mandi_id,
            transport_cost_per_quintal=max(0.0, transport_cost_per_quintal),
            other_cost_per_quintal=max(0.0, other_cost_per_quintal),
        )
        db.add(existing)
    db.commit()
    db.refresh(existing)
    return {"status": "saved", "mandi_id": mandi_id}
