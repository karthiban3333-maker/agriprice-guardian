from datetime import date, datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import asc, desc

from app.core.security import get_current_user
from app.database import get_db
from app.models.models import Crop, Mandi, MarketPrice, Prediction, Profile
from app.schemas.schemas import PredictionRequest
from ml.predict import generate_price_forecast

router = APIRouter(prefix="/api/predictions", tags=["AI Price Predictions"])


@router.get("")
def get_predictions(
    crop_id: str,
    mandi_id: str,
    horizon_days: int = Query(3, ge=1, le=7),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == mandi_id).first()
    if not crop or not mandi:
        raise HTTPException(status_code=404, detail="Crop or Mandi not found.")

    rows = (
        db.query(MarketPrice)
        .filter(
            MarketPrice.crop_id == crop_id,
            MarketPrice.mandi_id == mandi_id,
            MarketPrice.verification_status == "verified",
        )
        .order_by(asc(MarketPrice.price_date))
        .all()
    )

    history = [
        {
            "price_date": r.price_date.isoformat(),
            "modal_price": r.modal_price,
            "arrival_quantity": r.arrival_quantity,
        }
        for r in rows
    ]

    result = generate_price_forecast(
        historical_records=history,
        crop_id=crop_id,
        mandi_id=mandi_id,
        horizon_days=horizon_days,
    )

    # Check last stored prediction timestamp
    latest_pred = (
        db.query(Prediction)
        .filter(Prediction.crop_id == crop_id, Prediction.mandi_id == mandi_id)
        .order_by(desc(Prediction.created_at))
        .first()
    )

    return {
        "crop": {"id": crop.id, "name": crop.name, "variety": crop.variety},
        "mandi": {"id": mandi.id, "name": mandi.name, "district": mandi.district},
        "horizon_days": horizon_days,
        "last_model_update": latest_pred.created_at.isoformat() if latest_pred else datetime.utcnow().isoformat(),
        "history": history[-30:],
        **result,
    }


@router.post("/generate")
def generate_and_store_predictions(
    payload: PredictionRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == payload.mandi_id).first()
    if not crop or not mandi:
        raise HTTPException(status_code=404, detail="Crop or Mandi not found.")

    rows = (
        db.query(MarketPrice)
        .filter(
            MarketPrice.crop_id == payload.crop_id,
            MarketPrice.mandi_id == payload.mandi_id,
            MarketPrice.verification_status == "verified",
        )
        .order_by(asc(MarketPrice.price_date))
        .all()
    )

    history = [
        {
            "price_date": r.price_date.isoformat(),
            "modal_price": r.modal_price,
            "arrival_quantity": r.arrival_quantity,
        }
        for r in rows
    ]

    result = generate_price_forecast(
        historical_records=history,
        crop_id=payload.crop_id,
        mandi_id=payload.mandi_id,
        horizon_days=payload.horizon_days,
    )

    if result["can_forecast"]:
        today = date.today()
        for fc in result["forecasts"]:
            target_dt = date.fromisoformat(fc["target_date"])
            existing = (
                db.query(Prediction)
                .filter(
                    Prediction.crop_id == payload.crop_id,
                    Prediction.mandi_id == payload.mandi_id,
                    Prediction.prediction_date == today,
                    Prediction.target_date == target_dt,
                    Prediction.model_name == result["model_name"],
                )
                .first()
            )
            if existing:
                existing.predicted_price = fc["predicted_price"]
                existing.lower_price = fc["lower_price"]
                existing.upper_price = fc["upper_price"]
                existing.mae_score = result["mae_score"]
                existing.trend = result["trend"]
                existing.created_at = datetime.utcnow()
            else:
                db.add(
                    Prediction(
                        crop_id=payload.crop_id,
                        mandi_id=payload.mandi_id,
                        prediction_date=today,
                        target_date=target_dt,
                        predicted_price=fc["predicted_price"],
                        lower_price=fc["lower_price"],
                        upper_price=fc["upper_price"],
                        model_name=result["model_name"],
                        mae_score=result["mae_score"],
                        trend=result["trend"],
                    )
                )
        db.commit()

    return {
        "crop": {"id": crop.id, "name": crop.name, "variety": crop.variety},
        "mandi": {"id": mandi.id, "name": mandi.name, "district": mandi.district},
        "horizon_days": payload.horizon_days,
        "last_model_update": datetime.utcnow().isoformat(),
        "history": history[-30:],
        **result,
    }
