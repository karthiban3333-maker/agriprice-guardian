from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import asc

from app.core.security import get_current_user
from app.database import get_db
from app.models.models import Crop, Mandi, MarketPrice, Profile
from app.schemas.schemas import AnomalyAnalyzeRequest
from ml.anomaly_detection import analyze_market_glut

router = APIRouter(prefix="/api/anomalies", tags=["Market Glut Detection"])


def _run_anomaly_scan(db: Session, crop_id: Optional[str] = None, mandi_id: Optional[str] = None):
    crops = db.query(Crop).filter(Crop.is_active.is_(True))
    if crop_id:
        crops = crops.filter(Crop.id == crop_id)
    mandis = db.query(Mandi).filter(Mandi.is_active.is_(True))
    if mandi_id:
        mandis = mandis.filter(Mandi.id == mandi_id)

    crop_list = crops.all()
    mandi_list = mandis.all()

    results = []
    for c in crop_list:
        for m in mandi_list:
            rows = (
                db.query(MarketPrice)
                .filter(
                    MarketPrice.crop_id == c.id,
                    MarketPrice.mandi_id == m.id,
                    MarketPrice.verification_status == "verified",
                )
                .order_by(asc(MarketPrice.price_date))
                .all()
            )
            if not rows:
                continue

            analysis = analyze_market_glut(
                [
                    {
                        "price_date": r.price_date.isoformat(),
                        "modal_price": r.modal_price,
                        "arrival_quantity": r.arrival_quantity,
                    }
                    for r in rows
                ]
            )
            results.append(
                {
                    "crop_id": c.id,
                    "crop_name": c.name,
                    "mandi_id": m.id,
                    "mandi_name": m.name,
                    "district": m.district,
                    **analysis,
                }
            )

    # Sort warnings first, then by arrival Z-score descending
    results.sort(
        key=lambda x: (
            not x["is_oversupply_warning"],
            -(x["arrival_z_score"] if x["arrival_z_score"] is not None else -99.0),
        )
    )
    return results


@router.get("")
def get_anomalies(
    crop_id: Optional[str] = Query(None),
    mandi_id: Optional[str] = Query(None),
    warnings_only: bool = Query(False),
    db: Session = Depends(get_db),
):
    items = _run_anomaly_scan(db, crop_id=crop_id, mandi_id=mandi_id)
    if warnings_only:
        items = [x for x in items if x["is_oversupply_warning"]]
    return {
        "total_analyzed": len(items),
        "oversupply_warnings_count": sum(1 for x in items if x["is_oversupply_warning"]),
        "anomalies": items,
    }


@router.post("/analyze")
def analyze_anomalies(
    payload: AnomalyAnalyzeRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = _run_anomaly_scan(db, crop_id=payload.crop_id, mandi_id=payload.mandi_id)
    return {
        "total_analyzed": len(items),
        "oversupply_warnings_count": sum(1 for x in items if x["is_oversupply_warning"]),
        "anomalies": items,
    }
