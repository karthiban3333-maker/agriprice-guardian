from datetime import date, datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.security import require_farmer, require_registered_farmer
from app.database import get_db
from app.models.models import (
    BuyBid,
    Crop,
    DealerProfile,
    FarmerStock,
    Interest,
    Mandi,
    Notification,
    Profile,
)
from app.schemas.schemas import (
    FarmerStockCreate,
    FarmerStockOut,
    FarmerStockUpdate,
    InterestCreate,
    InterestOut,
    InterestStatusUpdate,
)
from app.services.crop_aliases import canonical_crop_key
from app.services.matching import (
    assign_interest_token_and_notify,
    compute_bid_net_return,
    expire_stale_bids,
    grade_matches,
    serialize_interest,
)

router = APIRouter(tags=["Farmer Stock & Buyer Matching"])


def _to_stock_out(db: Session, st: FarmerStock) -> FarmerStockOut:
    crop = db.query(Crop).filter(Crop.id == st.crop_id).first()
    return FarmerStockOut(
        id=st.id,
        user_id=st.user_id,
        crop_id=st.crop_id,
        crop_name=crop.name if crop else "Crop",
        crop_name_ta=crop.name_ta if crop else None,
        variety=crop.variety if crop else "Local",
        quantity_kg=st.quantity_kg,
        quantity_quintals=round(st.quantity_kg / 100.0, 2),
        grade=getattr(st, "grade", "B") or "B",
        expected_price_per_quintal=st.expected_price_per_quintal,
        ready_date=st.ready_date,
        status=st.status,
        created_at=st.created_at,
    )


@router.get("/api/stock", response_model=List[FarmerStockOut])
def list_my_stock(
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(FarmerStock)
        .filter(FarmerStock.user_id == current_user.id)
        .order_by(desc(FarmerStock.created_at))
        .all()
    )
    return [_to_stock_out(db, r) for r in rows]


@router.post("/api/stock", response_model=FarmerStockOut, status_code=status.HTTP_201_CREATED)
def create_stock(
    payload: FarmerStockCreate,
    current_user: Profile = Depends(require_registered_farmer),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id, Crop.is_active.is_(True)).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Selected crop not found.")

    st = FarmerStock(
        user_id=current_user.id,
        crop_id=crop.id,
        quantity_kg=round(payload.quantity_kg, 2),
        grade=payload.grade,
        expected_price_per_quintal=payload.expected_price_per_quintal,
        ready_date=payload.ready_date or date.today(),
        status="available",
    )
    db.add(st)
    db.commit()
    db.refresh(st)
    return _to_stock_out(db, st)


@router.patch("/api/stock/{id}", response_model=FarmerStockOut)
def update_stock(
    id: str,
    payload: FarmerStockUpdate,
    current_user: Profile = Depends(require_registered_farmer),
    db: Session = Depends(get_db),
):
    st = db.query(FarmerStock).filter(FarmerStock.id == id, FarmerStock.user_id == current_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Stock listing not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(st, k, v)
    db.commit()
    db.refresh(st)
    return _to_stock_out(db, st)


@router.delete("/api/stock/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_stock(
    id: str,
    current_user: Profile = Depends(require_registered_farmer),
    db: Session = Depends(get_db),
):
    st = db.query(FarmerStock).filter(FarmerStock.id == id, FarmerStock.user_id == current_user.id).first()
    if not st:
        raise HTTPException(status_code=404, detail="Stock listing not found.")
    db.delete(st)
    db.commit()
    return None


@router.get("/api/matching/best-buyers")
def get_best_buyers_for_stock(
    stock_id: str = Query(..., description="FarmerStock ID to find matched dealer buy bids"),
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    expire_stale_bids(db)
    stock = db.query(FarmerStock).filter(FarmerStock.id == stock_id, FarmerStock.user_id == current_user.id).first()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock listing not found.")

    stock_crop = db.query(Crop).filter(Crop.id == stock.crop_id).first()
    if not stock_crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    stock_key = canonical_crop_key(stock_crop.name)

    now = datetime.utcnow()
    active_bids = (
        db.query(BuyBid)
        .filter(
            BuyBid.is_active.is_(True),
            BuyBid.is_flagged.is_(False),
            BuyBid.valid_until >= now,
            BuyBid.min_qty_kg <= stock.quantity_kg,
            BuyBid.max_qty_kg >= stock.quantity_kg,
        )
        .all()
    )

    existing_interests = db.query(Interest).filter(Interest.farmer_stock_id == stock.id).all()
    interest_by_bid = {i.bid_id: i for i in existing_interests if i.bid_id}
    interest_by_dealer = {i.dealer_id: i for i in existing_interests if i.dealer_id}

    buyers = []
    for bid in active_bids:
        bid_crop = db.query(Crop).filter(Crop.id == bid.crop_id).first()
        if not bid_crop:
            continue
        if bid.crop_id != stock.crop_id and canonical_crop_key(bid_crop.name) != stock_key:
            continue
        if not grade_matches(getattr(stock, "grade", "B"), getattr(bid, "grade", "ANY")):
            continue

        dealer = db.query(DealerProfile).filter(DealerProfile.id == bid.dealer_id, DealerProfile.status == "approved").first()
        if not dealer:
            continue
        mandi = db.query(Mandi).filter(Mandi.id == dealer.mandi_id).first()
        if not mandi:
            continue
        dealer_user = db.query(Profile).filter(Profile.id == dealer.user_id, Profile.is_active.is_(True)).first()
        if not dealer_user:
            continue

        metrics = compute_bid_net_return(db, stock, current_user, bid, mandi, stock_crop)
        rel_interest = interest_by_bid.get(bid.id) or interest_by_dealer.get(dealer.id)
        is_accepted = bool(rel_interest and rel_interest.status == "accepted")

        buyers.append(
            {
                "bid_id": bid.id,
                "dealer_id": dealer.id,
                "business_name": dealer.business_name,
                "mandi_id": mandi.id,
                "mandi_name": mandi.name,
                "mandi_district": mandi.district,
                "mandi_latitude": mandi.latitude,
                "mandi_longitude": mandi.longitude,
                "crop_name": bid_crop.name,
                "crop_name_ta": bid_crop.name_ta,
                "price_per_quintal": bid.price_per_quintal,
                "price_per_kg": round(bid.price_per_quintal / 100.0, 2),
                "min_qty_kg": bid.min_qty_kg,
                "max_qty_kg": bid.max_qty_kg,
                "grade": getattr(bid, "grade", "ANY") or "ANY",
                "valid_until": bid.valid_until.isoformat(),
                "is_demo": bool(bid.is_demo or dealer.is_demo),
                "interest_id": rel_interest.id if rel_interest else None,
                "interest_status": rel_interest.status if rel_interest else None,
                "interest_initiator": rel_interest.initiator if rel_interest else None,
                "dealer_phone": dealer_user.phone if is_accepted else None,
                **metrics,
            }
        )

    buyers.sort(key=lambda b: b["estimated_net_return"], reverse=True)
    return {
        "stock": _to_stock_out(db, stock),
        "total_matches": len(buyers),
        "buyers": buyers,
    }


@router.get("/api/farmer/interests", response_model=List[InterestOut])
def list_farmer_interests(
    current_user: Profile = Depends(require_farmer),
    db: Session = Depends(get_db),
):
    expire_stale_bids(db)
    stock_ids = [s.id for s in db.query(FarmerStock.id).filter(FarmerStock.user_id == current_user.id).all()]
    if not stock_ids:
        return []
    rows = (
        db.query(Interest)
        .filter(Interest.farmer_stock_id.in_(stock_ids))
        .order_by(desc(Interest.created_at))
        .all()
    )
    return [InterestOut(**serialize_interest(db, r, "farmer")) for r in rows]


@router.post("/api/farmer/interests", response_model=InterestOut, status_code=status.HTTP_201_CREATED)
def farmer_send_interest(
    payload: InterestCreate,
    current_user: Profile = Depends(require_registered_farmer),
    db: Session = Depends(get_db),
):
    stock = db.query(FarmerStock).filter(FarmerStock.id == payload.farmer_stock_id, FarmerStock.user_id == current_user.id).first()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock listing not found.")
    if not payload.bid_id:
        raise HTTPException(status_code=400, detail="bid_id is required to express interest in a buyer bid.")

    bid = db.query(BuyBid).filter(BuyBid.id == payload.bid_id, BuyBid.is_active.is_(True), BuyBid.is_flagged.is_(False)).first()
    if not bid or bid.valid_until < datetime.utcnow():
        raise HTTPException(status_code=404, detail="Buy bid is no longer active.")

    dealer = db.query(DealerProfile).filter(DealerProfile.id == bid.dealer_id, DealerProfile.status == "approved").first()
    if not dealer:
        raise HTTPException(status_code=404, detail="Dealer is not approved.")

    existing = (
        db.query(Interest)
        .filter(
            Interest.farmer_stock_id == stock.id,
            Interest.dealer_id == dealer.id,
            Interest.status.in_(["pending", "accepted"]),
        )
        .first()
    )
    if existing:
        return InterestOut(**serialize_interest(db, existing, "farmer"))

    interest = Interest(
        farmer_stock_id=stock.id,
        bid_id=bid.id,
        dealer_id=dealer.id,
        initiator="farmer",
        status="pending",
        note=payload.note.strip() if payload.note else None,
    )
    db.add(interest)

    crop = db.query(Crop).filter(Crop.id == stock.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == dealer.mandi_id).first()
    db.add(
        Notification(
            user_id=dealer.user_id,
            title=f"Farmer offer: {stock.quantity_kg:.0f} kg {crop.name if crop else 'crop'}",
            message=f"A farmer in {current_user.district} is interested in your ₹{bid.price_per_quintal:.0f}/qtl bid for {crop.name if crop else 'crop'}. Accept in Dealer Interests to connect.",
            crop_name=crop.name if crop else None,
            mandi_name=mandi.name if mandi else None,
            triggered_price=bid.price_per_quintal,
            status="unread",
        )
    )
    db.commit()
    db.refresh(interest)
    return InterestOut(**serialize_interest(db, interest, "farmer"))


@router.patch("/api/farmer/interests/{id}", response_model=InterestOut)
def farmer_respond_interest(
    id: str,
    payload: InterestStatusUpdate,
    current_user: Profile = Depends(require_registered_farmer),
    db: Session = Depends(get_db),
):
    stock_ids = [s.id for s in db.query(FarmerStock.id).filter(FarmerStock.user_id == current_user.id).all()]
    interest = db.query(Interest).filter(Interest.id == id, Interest.farmer_stock_id.in_(stock_ids)).first()
    if not interest:
        raise HTTPException(status_code=404, detail="Interest not found.")
    if interest.status != "pending":
        raise HTTPException(status_code=400, detail=f"Interest is already {interest.status}.")

    interest.status = payload.status
    interest.updated_at = datetime.utcnow()

    if payload.status == "accepted" and interest.dealer_id:
        assign_interest_token_and_notify(db, interest)
        dealer = db.query(DealerProfile).filter(DealerProfile.id == interest.dealer_id).first()
        stock = db.query(FarmerStock).filter(FarmerStock.id == interest.farmer_stock_id).first()
        crop = db.query(Crop).filter(Crop.id == stock.crop_id).first() if stock else None
        if dealer:
            db.add(
                Notification(
                    user_id=dealer.user_id,
                    title=f"Farmer accepted your buy interest (Token #{interest.token_no})",
                    message=f"{current_user.full_name} accepted your interest for {stock.quantity_kg if stock else 0:.0f} kg {crop.name if crop else 'crop'}. Token #{interest.token_no} ({interest.slot_date}, {interest.slot_label}).",
                    crop_name=crop.name if crop else None,
                    status="unread",
                )
            )

    db.commit()
    db.refresh(interest)
    return InterestOut(**serialize_interest(db, interest, "farmer"))
