from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_farmer
from app.database import get_db
from app.models.models import Crop, FarmerCrop, Profile
from app.schemas.schemas import CropOut, FarmerCropCreate, FarmerCropOut

router = APIRouter(tags=["Crops"])


@router.get("/api/crops", response_model=List[CropOut])
def list_crops(include_inactive: bool = False, db: Session = Depends(get_db)):
    q = db.query(Crop)
    if not include_inactive:
        q = q.filter(Crop.is_active.is_(True))
    return q.order_by(Crop.name.asc()).all()


@router.get("/api/farmer/crops", response_model=List[FarmerCropOut])
def get_farmer_crops(
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    items = (
        db.query(FarmerCrop)
        .filter(FarmerCrop.user_id == current_user.id)
        .all()
    )
    return items


@router.post("/api/farmer/crops", response_model=FarmerCropOut, status_code=status.HTTP_201_CREATED)
def add_or_update_farmer_crop(
    payload: FarmerCropCreate,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id, Crop.is_active.is_(True)).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Selected crop not found or inactive.")

    existing = (
        db.query(FarmerCrop)
        .filter(FarmerCrop.user_id == current_user.id, FarmerCrop.crop_id == payload.crop_id)
        .first()
    )
    if existing:
        existing.expected_quantity = payload.expected_quantity
        db.commit()
        db.refresh(existing)
        return existing

    fc = FarmerCrop(
        user_id=current_user.id,
        crop_id=payload.crop_id,
        expected_quantity=payload.expected_quantity,
    )
    db.add(fc)
    db.commit()
    db.refresh(fc)
    return fc


@router.delete("/api/farmer/crops/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_farmer_crop(
    id: str,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    fc = (
        db.query(FarmerCrop)
        .filter(FarmerCrop.id == id, FarmerCrop.user_id == current_user.id)
        .first()
    )
    if not fc:
        raise HTTPException(status_code=404, detail="Farmer crop selection not found.")
    db.delete(fc)
    db.commit()
    return None
