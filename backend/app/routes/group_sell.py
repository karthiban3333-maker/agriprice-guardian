from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.security import require_farmer
from app.database import get_db
from app.models.models import (
    Crop,
    Mandi,
    Profile,
    SharedTransportPool,
    SharedTransportParticipant,
)
from app.schemas.schemas import GroupSellCreate, GroupSellJoin

router = APIRouter(prefix="/api/group-sell", tags=["Shared Transport Coordination"])


def _serialize_pool(pool: SharedTransportPool, current_user_id: str, db: Session) -> dict:
    crop = db.query(Crop).filter(Crop.id == pool.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == pool.mandi_id).first()

    participants_out = []
    total_qty = 0.0
    is_joined = False

    for p in pool.participants:
        u = db.query(Profile).filter(Profile.id == p.user_id).first()
        first_name = u.full_name.split()[0] if u and u.full_name else "Farmer"
        village = u.village or u.district if u else pool.district
        total_qty += float(p.quantity_quintals)
        if p.user_id == current_user_id:
            is_joined = True
        # Privacy: only expose first_name, village, quantity_quintals (NO phone/email!)
        participants_out.append(
            {
                "first_name": first_name,
                "village": village,
                "quantity_quintals": p.quantity_quintals,
                "is_self": p.user_id == current_user_id,
            }
        )

    split_cost = round(pool.estimated_total_truck_cost / total_qty, 2) if total_qty > 0 else pool.estimated_total_truck_cost

    return {
        "id": pool.id,
        "district": pool.district,
        "crop_id": pool.crop_id,
        "crop_name": crop.name if crop else "Crop",
        "mandi_id": pool.mandi_id,
        "mandi_name": mandi.name if mandi else "Mandi",
        "target_date": pool.target_date.isoformat(),
        "estimated_total_truck_cost": pool.estimated_total_truck_cost,
        "total_quintals": round(total_qty, 2),
        "estimated_split_cost_per_quintal": split_cost,
        "notes": pool.notes,
        "status": pool.status,
        "is_owner": pool.creator_user_id == current_user_id,
        "is_joined": is_joined,
        "participant_count": len(participants_out),
        "participants": participants_out,
        "disclaimer": "Coordination tool only — no payments, no guarantees.",
    }


@router.get("")
def list_shared_transport_pools(
    district: Optional[str] = Query(None),
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    target_district = district or current_user.district
    pools = (
        db.query(SharedTransportPool)
        .filter(SharedTransportPool.district.ilike(target_district))
        .order_by(desc(SharedTransportPool.created_at))
        .all()
    )
    return {
        "district": target_district,
        "pools": [_serialize_pool(p, current_user.id, db) for p in pools],
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_shared_transport_pool(
    payload: GroupSellCreate,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == payload.mandi_id).first()
    if not crop or not mandi:
        raise HTTPException(status_code=404, detail="Crop or Mandi not found.")

    pool = SharedTransportPool(
        creator_user_id=current_user.id,
        district=current_user.district,
        crop_id=payload.crop_id,
        mandi_id=payload.mandi_id,
        target_date=payload.target_date,
        estimated_total_truck_cost=payload.estimated_total_truck_cost,
        notes=payload.notes,
        status="open",
    )
    db.add(pool)
    db.flush()

    db.add(
        SharedTransportParticipant(
            pool_id=pool.id,
            user_id=current_user.id,
            quantity_quintals=payload.quantity_quintals,
        )
    )
    db.commit()
    db.refresh(pool)
    return _serialize_pool(pool, current_user.id, db)


@router.post("/{id}/join")
def join_shared_transport_pool(
    id: str,
    payload: GroupSellJoin,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    pool = db.query(SharedTransportPool).filter(SharedTransportPool.id == id).first()
    if not pool:
        raise HTTPException(status_code=404, detail="Shared transport pool not found.")
    if pool.district.lower() != current_user.district.lower():
        raise HTTPException(
            status_code=403,
            detail="You can only join shared transport pools in your registered district.",
        )

    existing = (
        db.query(SharedTransportParticipant)
        .filter(
            SharedTransportParticipant.pool_id == id,
            SharedTransportParticipant.user_id == current_user.id,
        )
        .first()
    )
    if existing:
        existing.quantity_quintals = payload.quantity_quintals
    else:
        db.add(
            SharedTransportParticipant(
                pool_id=id,
                user_id=current_user.id,
                quantity_quintals=payload.quantity_quintals,
            )
        )
    db.commit()
    db.refresh(pool)
    return _serialize_pool(pool, current_user.id, db)


@router.delete("/{id}/leave")
def leave_shared_transport_pool(
    id: str,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    pool = db.query(SharedTransportPool).filter(SharedTransportPool.id == id).first()
    if not pool:
        raise HTTPException(status_code=404, detail="Pool not found.")
    if pool.creator_user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Pool creator cannot leave; delete the pool instead.")

    part = (
        db.query(SharedTransportParticipant)
        .filter(
            SharedTransportParticipant.pool_id == id,
            SharedTransportParticipant.user_id == current_user.id,
        )
        .first()
    )
    if not part:
        raise HTTPException(status_code=404, detail="Participation record not found.")
    db.delete(part)
    db.commit()
    db.refresh(pool)
    return _serialize_pool(pool, current_user.id, db)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shared_transport_pool(
    id: str,
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    pool = db.query(SharedTransportPool).filter(SharedTransportPool.id == id).first()
    if not pool:
        raise HTTPException(status_code=404, detail="Pool not found.")
    if pool.creator_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the pool creator can delete this pool.")
    db.delete(pool)
    db.commit()
    return None
