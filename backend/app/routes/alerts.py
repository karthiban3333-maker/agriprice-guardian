from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.security import require_farmer, require_registered_farmer
from app.database import get_db
from app.models.models import PriceAlert, Crop, Mandi, MarketPrice, Profile
from app.schemas.schemas import AlertCreate, AlertUpdate, AlertOut
from app.services.alert_engine import evaluate_alerts_for_price

router = APIRouter(prefix="/api/alerts", tags=["Price Alerts"])


def _to_alert_out(a: PriceAlert, crop: Crop, mandi: Mandi | None) -> AlertOut:
    return AlertOut(
        id=a.id,
        user_id=a.user_id,
        crop_id=a.crop_id,
        crop_name=crop.name,
        mandi_id=a.mandi_id,
        mandi_name=mandi.name if mandi else "All Selected Markets",
        target_price=a.target_price,
        condition=a.condition,
        percentage_threshold=a.percentage_threshold,
        is_active=a.is_active,
        created_at=a.created_at,
    )


@router.get("", response_model=List[AlertOut])
def list_my_alerts(
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    alerts = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == current_user.id)
        .order_by(desc(PriceAlert.created_at))
        .all()
    )
    res = []
    for a in alerts:
        crop = db.query(Crop).filter(Crop.id == a.crop_id).first()
        mandi = db.query(Mandi).filter(Mandi.id == a.mandi_id).first() if a.mandi_id else None
        if crop:
            res.append(_to_alert_out(a, crop, mandi))
    return res


@router.post("", response_model=AlertOut, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreate,
    current_user: Profile = Depends(require_registered_farmer),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    mandi = None
    if payload.mandi_id:
        mandi = db.query(Mandi).filter(Mandi.id == payload.mandi_id).first()
        if not mandi:
            raise HTTPException(status_code=404, detail="Mandi not found.")

    alert = PriceAlert(
        user_id=current_user.id,
        crop_id=payload.crop_id,
        mandi_id=payload.mandi_id,
        target_price=payload.target_price,
        condition=payload.condition,
        percentage_threshold=payload.percentage_threshold,
        is_active=payload.is_active,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)

    # Immediately evaluate against the latest verified price record(s) for this crop
    if alert.is_active:
        pq = db.query(MarketPrice).filter(
            MarketPrice.crop_id == alert.crop_id,
            MarketPrice.verification_status == "verified",
        )
        if alert.mandi_id:
            pq = pq.filter(MarketPrice.mandi_id == alert.mandi_id)
        latest_prices = pq.order_by(desc(MarketPrice.price_date)).limit(5).all()
        for mp in latest_prices:
            evaluate_alerts_for_price(db, mp)

    return _to_alert_out(alert, crop, mandi)


@router.patch("/{id}", response_model=AlertOut)
def update_alert(
    id: str,
    payload: AlertUpdate,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    alert = (
        db.query(PriceAlert)
        .filter(PriceAlert.id == id, PriceAlert.user_id == current_user.id)
        .first()
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(alert, field, val)
    db.commit()
    db.refresh(alert)

    crop = db.query(Crop).filter(Crop.id == alert.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == alert.mandi_id).first() if alert.mandi_id else None
    return _to_alert_out(alert, crop, mandi)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alert(
    id: str,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    alert = (
        db.query(PriceAlert)
        .filter(PriceAlert.id == id, PriceAlert.user_id == current_user.id)
        .first()
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    db.delete(alert)
    db.commit()
    return None
