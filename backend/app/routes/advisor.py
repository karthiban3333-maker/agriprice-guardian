from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import require_farmer
from app.database import get_db
from app.models.models import Profile
from app.schemas.schemas import AdvisorRequest
from app.services.advisor import build_advisor_recommendation
from app.services.weather import make_advisor_weather_fn

router = APIRouter(prefix="/api/advisor", tags=["Sell-or-Hold Advisor"])


@router.post("/recommend")
def recommend_sell_or_hold(
    payload: AdvisorRequest,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    try:
        return build_advisor_recommendation(
            db=db,
            farmer=current_user,
            crop_id=payload.crop_id,
            quantity_quintals=payload.quantity_quintals,
            variety=payload.variety,
            origin_lat=payload.origin_lat,
            origin_lng=payload.origin_lng,
            storage_cost_per_quintal_per_day=payload.storage_cost_per_quintal_per_day,
            max_distance_km=payload.max_distance_km,
            min_uplift_pct=payload.min_uplift_pct,
            min_uplift_per_quintal=payload.min_uplift_per_quintal,
            weather_penalty_fn=make_advisor_weather_fn(db),
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
