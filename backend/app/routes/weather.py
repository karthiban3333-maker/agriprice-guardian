from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.models import Mandi
from app.services.weather import get_mandi_weather

router = APIRouter(prefix="/api/weather", tags=["Weather Risk"])


@router.get("/mandi/{id}")
def get_weather_for_mandi(id: str, db: Session = Depends(get_db)):
    mandi = db.query(Mandi).filter(Mandi.id == id).first()
    if not mandi:
        raise HTTPException(status_code=404, detail="Mandi not found.")
    return get_mandi_weather(db, mandi)
