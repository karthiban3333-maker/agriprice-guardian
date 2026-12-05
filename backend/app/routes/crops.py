from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_farmer, require_registered_farmer, require_farmer_or_dealer
from app.database import get_db
from app.models.models import Crop, CropShelfLife, FarmerCrop, Profile
from app.schemas.schemas import CropCreate, CropOut, CustomCropCreate, FarmerCropCreate, FarmerCropOut
from app.services.crop_aliases import CANONICAL_TAMIL_NAMES, canonical_crop_key, find_existing_crop_by_alias

router = APIRouter(tags=["Crops"])


@router.get("/api/crops", response_model=List[CropOut])
def list_crops(include_inactive: bool = False, db: Session = Depends(get_db)):
    q = db.query(Crop)
    if not include_inactive:
        q = q.filter(Crop.is_active.is_(True))
    return q.order_by(Crop.name.asc()).all()


@router.post("/api/crops/custom", response_model=CropOut, status_code=status.HTTP_201_CREATED)
def add_or_resolve_custom_crop(
    payload: CustomCropCreate,
    current_user: Profile = Depends(require_farmer_or_dealer),
    db: Session = Depends(get_db),
):
    existing = find_existing_crop_by_alias(db, payload.name, payload.variety)
    if existing:
        return existing
    if payload.name_ta:
        existing_ta = find_existing_crop_by_alias(db, payload.name_ta, payload.variety)
        if existing_ta:
            return existing_ta

    canonical_key = canonical_crop_key(payload.name)
    display_en = payload.name.strip()
    name_ta = (payload.name_ta or "").strip() or CANONICAL_TAMIL_NAMES.get(canonical_key)

    crop = Crop(
        name=display_en,
        name_ta=name_ta,
        variety=payload.variety.strip() or "Local",
        unit="Quintal",
        is_active=True,
    )
    db.add(crop)
    db.flush()
    db.add(
        CropShelfLife(
            crop_id=crop.id,
            shelf_life_days=4,
            spoilage_rate_per_day=0.05,
            notes="Custom crop added from marketplace",
        )
    )
    db.commit()
    db.refresh(crop)
    return crop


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
    current_user: Profile = Depends(require_registered_farmer),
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
