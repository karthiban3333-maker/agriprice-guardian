from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.security import create_access_token, hash_password, require_dealer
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
from app.routes.auth import verify_phone_otp_record
from app.schemas.schemas import (
    AuthResponse,
    BuyBidCreate,
    BuyBidOut,
    BuyBidUpdate,
    DealerProfileOut,
    DealerQualityCheckRequest,
    DealerRegisterRequest,
    InterestCreate,
    InterestOut,
    InterestStatusUpdate,
    ProfileOut,
)
from app.services.crop_aliases import canonical_crop_key
from app.services.geo import haversine_km
from app.services.matching import (
    assign_interest_token_and_notify,
    check_and_flag_excessive_dealer_downgrades,
    compute_farmer_grade_accuracy_label,
    default_eod_valid_until,
    expire_stale_bids,
    mask_farmer_name,
    resolve_bid_price_for_grade,
    serialize_interest,
)
from app.services.sms_provider import get_sms_provider

router = APIRouter(prefix="/api/dealer", tags=["Mandi Dealer"])


def _get_dealer_profile(db: Session, user_id: str) -> DealerProfile:
    dp = db.query(DealerProfile).filter(DealerProfile.user_id == user_id).first()
    if not dp:
        raise HTTPException(status_code=404, detail="Dealer profile not found.")
    return dp


def _require_approved_dealer(db: Session, current_user: Profile) -> DealerProfile:
    dp = _get_dealer_profile(db, current_user.id)
    if dp.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Dealer account is {dp.status}. Administrator approval is required before posting bids or contacting farmers.",
        )
    return dp


def _to_dealer_out(db: Session, dp: DealerProfile) -> DealerProfileOut:
    mandi = db.query(Mandi).filter(Mandi.id == dp.mandi_id).first()
    owner = db.query(Profile).filter(Profile.id == dp.user_id).first()
    return DealerProfileOut(
        id=dp.id,
        user_id=dp.user_id,
        mandi_id=dp.mandi_id,
        mandi_name=mandi.name if mandi else None,
        mandi_district=mandi.district if mandi else None,
        business_name=dp.business_name,
        licence_no=dp.licence_no,
        status=dp.status,
        is_demo=dp.is_demo,
        owner_name=owner.full_name if owner else None,
        owner_phone=owner.phone if owner else None,
        created_at=dp.created_at,
    )


def _to_bid_out(db: Session, bid: BuyBid) -> BuyBidOut:
    crop = db.query(Crop).filter(Crop.id == bid.crop_id).first()
    return BuyBidOut(
        id=bid.id,
        dealer_id=bid.dealer_id,
        crop_id=bid.crop_id,
        crop_name=crop.name if crop else None,
        crop_name_ta=crop.name_ta if crop else None,
        variety=crop.variety if crop else None,
        price_per_quintal=bid.price_per_quintal,
        price_per_kg=round(bid.price_per_quintal / 100.0, 2),
        price_a=getattr(bid, "price_a", None),
        price_b=getattr(bid, "price_b", None),
        price_c=getattr(bid, "price_c", None),
        min_qty_kg=bid.min_qty_kg,
        max_qty_kg=bid.max_qty_kg,
        grade=getattr(bid, "grade", "ANY") or "ANY",
        valid_until=bid.valid_until,
        is_active=bid.is_active,
        is_demo=bid.is_demo,
        is_flagged=bid.is_flagged,
        flag_reason=bid.flag_reason,
        created_at=bid.created_at,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_dealer(payload: DealerRegisterRequest, db: Session = Depends(get_db)):
    norm_phone = verify_phone_otp_record(db, payload.phone, payload.otp)

    mandi = db.query(Mandi).filter(Mandi.id == payload.mandi_id).first()
    if not mandi:
        raise HTTPException(status_code=404, detail="Selected mandi not found.")

    existing_profile = db.query(Profile).filter(Profile.phone == norm_phone).first()
    if existing_profile:
        if existing_profile.role != "dealer":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This phone number is already registered with another role.",
            )
        existing_dp = db.query(DealerProfile).filter(DealerProfile.user_id == existing_profile.id).first()
        if existing_dp:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Dealer account already exists for this phone. Please sign in with OTP or PIN.",
            )
        user = existing_profile
    else:
        user = Profile(
            email=None,
            phone=norm_phone,
            password_hash=None,
            full_name=payload.full_name.strip(),
            role="dealer",
            is_guest=False,
            district=(payload.district or mandi.district).strip(),
            village=mandi.name,
            preferred_language=payload.preferred_language,
            latitude=mandi.latitude,
            longitude=mandi.longitude,
            pin_hash=hash_password(payload.pin) if payload.pin else None,
            is_active=True,
        )
        db.add(user)
        db.flush()

    dp = DealerProfile(
        user_id=user.id,
        mandi_id=mandi.id,
        business_name=payload.business_name.strip(),
        licence_no=payload.licence_no.strip() if payload.licence_no else None,
        status="pending",
        is_demo=False,
    )
    db.add(dp)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, None, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.get("/profile", response_model=DealerProfileOut)
def get_my_dealer_profile(
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _get_dealer_profile(db, current_user.id)
    return _to_dealer_out(db, dp)


@router.get("/bids", response_model=List[BuyBidOut])
def list_my_bids(
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    expire_stale_bids(db)
    dp = _get_dealer_profile(db, current_user.id)
    bids = (
        db.query(BuyBid)
        .filter(BuyBid.dealer_id == dp.id)
        .order_by(desc(BuyBid.created_at))
        .all()
    )
    return [_to_bid_out(db, b) for b in bids]


@router.post("/bids", response_model=BuyBidOut, status_code=status.HTTP_201_CREATED)
def create_buy_bid(
    payload: BuyBidCreate,
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _require_approved_dealer(db, current_user)
    crop = db.query(Crop).filter(Crop.id == payload.crop_id, Crop.is_active.is_(True)).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Selected crop not found.")
    if payload.min_qty_kg > payload.max_qty_kg:
        raise HTTPException(status_code=400, detail="Minimum quantity cannot exceed maximum quantity.")

    valid_until = payload.valid_until or default_eod_valid_until()
    bid = BuyBid(
        dealer_id=dp.id,
        crop_id=crop.id,
        price_per_quintal=round(payload.price_per_quintal, 2),
        price_a=round(payload.price_a, 2) if payload.price_a else None,
        price_b=round(payload.price_b, 2) if payload.price_b else None,
        price_c=round(payload.price_c, 2) if payload.price_c else None,
        min_qty_kg=payload.min_qty_kg,
        max_qty_kg=payload.max_qty_kg,
        grade=payload.grade,
        valid_until=valid_until,
        is_active=True,
        is_demo=dp.is_demo,
    )
    db.add(bid)
    db.commit()
    db.refresh(bid)
    return _to_bid_out(db, bid)


@router.patch("/bids/{id}", response_model=BuyBidOut)
def update_buy_bid(
    id: str,
    payload: BuyBidUpdate,
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _require_approved_dealer(db, current_user)
    bid = db.query(BuyBid).filter(BuyBid.id == id, BuyBid.dealer_id == dp.id).first()
    if not bid:
        raise HTTPException(status_code=404, detail="Buy bid not found.")

    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(bid, k, v)
    if bid.min_qty_kg > bid.max_qty_kg:
        raise HTTPException(status_code=400, detail="Minimum quantity cannot exceed maximum quantity.")

    db.commit()
    db.refresh(bid)
    return _to_bid_out(db, bid)


@router.delete("/bids/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_buy_bid(
    id: str,
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _get_dealer_profile(db, current_user.id)
    bid = db.query(BuyBid).filter(BuyBid.id == id, BuyBid.dealer_id == dp.id).first()
    if not bid:
        raise HTTPException(status_code=404, detail="Buy bid not found.")
    db.delete(bid)
    db.commit()
    return None


@router.get("/stock-search")
def search_farmer_stock(
    crop: Optional[str] = Query(None, description="Crop ID or name/Tamil alias"),
    radius_km: float = Query(100.0, ge=5.0, le=500.0),
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _require_approved_dealer(db, current_user)
    mandi = db.query(Mandi).filter(Mandi.id == dp.mandi_id).first()
    center_lat = mandi.latitude if mandi else 11.0168
    center_lng = mandi.longitude if mandi else 76.9558

    stocks = (
        db.query(FarmerStock)
        .filter(FarmerStock.status == "available")
        .order_by(desc(FarmerStock.created_at))
        .all()
    )

    crop_filter = (crop or "").strip()
    crop_filter_key = canonical_crop_key(crop_filter) if crop_filter else ""

    existing_interests = (
        db.query(Interest)
        .filter(Interest.dealer_id == dp.id)
        .all()
    )
    interest_by_stock = {i.farmer_stock_id: i for i in existing_interests}

    items = []
    for st in stocks:
        crop_obj = db.query(Crop).filter(Crop.id == st.crop_id).first()
        farmer_user = db.query(Profile).filter(Profile.id == st.user_id).first()
        if not crop_obj or not farmer_user or farmer_user.is_guest:
            continue

        if crop_filter:
            matches_id = st.crop_id == crop_filter
            matches_name = (
                crop_filter_key == canonical_crop_key(crop_obj.name)
                or (crop_obj.name_ta and crop_filter_key == canonical_crop_key(crop_obj.name_ta))
                or crop_filter.lower() in crop_obj.name.lower()
            )
            if not (matches_id or matches_name):
                continue

        f_lat = farmer_user.latitude if farmer_user.latitude is not None else 11.0168
        f_lng = farmer_user.longitude if farmer_user.longitude is not None else 76.9558
        dist_km = round(haversine_km(center_lat, center_lng, f_lat, f_lng), 1)
        if dist_km > radius_km:
            continue

        existing_i = interest_by_stock.get(st.id)
        # Never expose phone number in stock search; phone is only returned on accepted interests
        items.append(
            {
                "stock_id": st.id,
                "crop_id": crop_obj.id,
                "crop_name": crop_obj.name,
                "crop_name_ta": crop_obj.name_ta,
                "variety": crop_obj.variety,
                "quantity_kg": st.quantity_kg,
                "quantity_quintals": round(st.quantity_kg / 100.0, 2),
                "grade": getattr(st, "grade", "B") or "B",
                "farmer_grade_accuracy_label": compute_farmer_grade_accuracy_label(
                    db, farmer_user.id, current_user.preferred_language or "ta"
                ),
                "expected_price_per_quintal": st.expected_price_per_quintal,
                "ready_date": st.ready_date.isoformat(),
                "farmer_display_name": mask_farmer_name(farmer_user.full_name),
                "district": farmer_user.district,
                "village": farmer_user.village,
                "approx_lat": round(f_lat, 2),
                "approx_lng": round(f_lng, 2),
                "distance_km": dist_km,
                "interest_id": existing_i.id if existing_i else None,
                "interest_status": existing_i.status if existing_i else None,
            }
        )

    items.sort(key=lambda x: x["distance_km"])
    return {
        "mandi_name": mandi.name if mandi else None,
        "radius_km": radius_km,
        "count": len(items),
        "stocks": items,
    }


@router.get("/interests", response_model=List[InterestOut])
def list_dealer_interests(
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    expire_stale_bids(db)
    dp = _get_dealer_profile(db, current_user.id)
    rows = (
        db.query(Interest)
        .filter(Interest.dealer_id == dp.id)
        .order_by(desc(Interest.created_at))
        .all()
    )
    return [
        InterestOut(**serialize_interest(db, r, "dealer", current_user.preferred_language or "ta"))
        for r in rows
    ]


@router.post("/interests", response_model=InterestOut, status_code=status.HTTP_201_CREATED)
def dealer_send_interest(
    payload: InterestCreate,
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _require_approved_dealer(db, current_user)
    stock = db.query(FarmerStock).filter(FarmerStock.id == payload.farmer_stock_id, FarmerStock.status == "available").first()
    if not stock:
        raise HTTPException(status_code=404, detail="Available farmer stock not found.")

    bid = None
    if payload.bid_id:
        bid = db.query(BuyBid).filter(BuyBid.id == payload.bid_id, BuyBid.dealer_id == dp.id).first()
        if not bid:
            raise HTTPException(status_code=404, detail="Referenced buy bid not found.")

    existing = (
        db.query(Interest)
        .filter(
            Interest.farmer_stock_id == stock.id,
            Interest.dealer_id == dp.id,
            Interest.status.in_(["pending", "accepted"]),
        )
        .first()
    )
    if existing:
        return InterestOut(**serialize_interest(db, existing, "dealer"))

    interest = Interest(
        farmer_stock_id=stock.id,
        bid_id=bid.id if bid else None,
        dealer_id=dp.id,
        initiator="dealer",
        status="pending",
        note=payload.note.strip() if payload.note else None,
    )
    db.add(interest)

    crop = db.query(Crop).filter(Crop.id == stock.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == dp.mandi_id).first()
    db.add(
        Notification(
            user_id=stock.user_id,
            title=f"Buyer interest from {dp.business_name}",
            message=f"{dp.business_name} ({mandi.name if mandi else 'Mandi'}) expressed interest in your {stock.quantity_kg:.0f} kg {crop.name if crop else 'crop'}. Accept in Best Buyers / My Stock to share your mobile number.",
            crop_name=crop.name if crop else None,
            mandi_name=mandi.name if mandi else None,
            triggered_price=bid.price_per_quintal if bid else stock.expected_price_per_quintal,
            status="unread",
        )
    )
    db.commit()
    db.refresh(interest)
    return InterestOut(**serialize_interest(db, interest, "dealer", current_user.preferred_language or "ta"))


@router.patch("/interests/{id}", response_model=InterestOut)
def dealer_respond_interest(
    id: str,
    payload: InterestStatusUpdate,
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _require_approved_dealer(db, current_user)
    interest = db.query(Interest).filter(Interest.id == id, Interest.dealer_id == dp.id).first()
    if not interest:
        raise HTTPException(status_code=404, detail="Interest not found.")
    if interest.status not in ("pending",):
        raise HTTPException(status_code=400, detail=f"Interest is already {interest.status}.")

    interest.status = payload.status
    interest.updated_at = datetime.utcnow()

    stock = db.query(FarmerStock).filter(FarmerStock.id == interest.farmer_stock_id).first()
    crop = db.query(Crop).filter(Crop.id == stock.crop_id).first() if stock else None
    mandi = db.query(Mandi).filter(Mandi.id == dp.mandi_id).first()
    if payload.status == "accepted" and stock:
        assign_interest_token_and_notify(db, interest)
        farmer_user = db.query(Profile).filter(Profile.id == stock.user_id).first()
        f_lang = (farmer_user.preferred_language if farmer_user else "ta").lower()
        notif_msg = (
            f"Accepted! {mandi.name if mandi else 'Mandi'}, {interest.slot_date}, {interest.slot_label}, Token {interest.token_no}"
            if f_lang == "en"
            else f"ஏற்கப்பட்டது! {mandi.name if mandi else 'Mandi'}, {interest.slot_date}, {interest.slot_label}, டோக்கன் {interest.token_no}"
        )
        db.add(
            Notification(
                user_id=stock.user_id,
                title=f"{dp.business_name} accepted your sale interest (Token #{interest.token_no})",
                message=notif_msg,
                crop_name=crop.name if crop else None,
                mandi_name=mandi.name if mandi else None,
                status="unread",
            )
        )

    db.commit()
    db.refresh(interest)
    return InterestOut(**serialize_interest(db, interest, "dealer", current_user.preferred_language or "ta"))


@router.patch("/interests/{id}/quality", response_model=InterestOut)
def dealer_quality_check_interest(
    id: str,
    payload: DealerQualityCheckRequest,
    current_user: Profile = Depends(require_dealer),
    db: Session = Depends(get_db),
):
    dp = _require_approved_dealer(db, current_user)
    interest = db.query(Interest).filter(Interest.id == id, Interest.dealer_id == dp.id).first()
    if not interest:
        raise HTTPException(status_code=404, detail="Interest not found.")
    if interest.status not in ("pending", "accepted"):
        raise HTTPException(status_code=400, detail=f"Cannot quality-check an interest with status {interest.status}.")

    stock = db.query(FarmerStock).filter(FarmerStock.id == interest.farmer_stock_id).first()
    if not stock:
        raise HTTPException(status_code=404, detail="Farmer stock not found.")
    crop = db.query(Crop).filter(Crop.id == stock.crop_id).first()
    farmer_user = db.query(Profile).filter(Profile.id == stock.user_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == dp.mandi_id).first()
    bid = db.query(BuyBid).filter(BuyBid.id == interest.bid_id).first() if interest.bid_id else None

    old_grade = getattr(stock, "grade", "B") or "B"
    interest.updated_at = datetime.utcnow()

    if payload.action == "confirm":
        eff_price = (
            resolve_bid_price_for_grade(bid, old_grade)
            if bid
            else (stock.expected_price_per_quintal or 0.0)
        )
        interest.quality_status = "confirmed"
        interest.final_grade = old_grade
        interest.final_price = eff_price if eff_price else None
        interest.downgrade_reason = None

        if farmer_user:
            crop_label = (crop.name_ta or crop.name) if (farmer_user.preferred_language == "ta" and crop) else (crop.name if crop else "crop")
            msg = (
                f"{dp.business_name} உங்கள் {crop_label} தரம் ({old_grade}) சரியென உறுதி செய்தார்."
                if farmer_user.preferred_language == "ta"
                else f"{dp.business_name} confirmed your {crop_label} quality (Grade {old_grade})."
            )
            db.add(
                Notification(
                    user_id=farmer_user.id,
                    title="Quality Confirmed" if farmer_user.preferred_language == "en" else "தரம் உறுதி செய்யப்பட்டது",
                    message=msg,
                    crop_name=crop.name if crop else None,
                    mandi_name=mandi.name if mandi else None,
                    triggered_price=eff_price or None,
                    status="unread",
                )
            )
    else:
        new_grade = payload.final_grade or "C"
        reason = payload.downgrade_reason or "mixed"
        new_price_qtl = payload.final_price or (
            resolve_bid_price_for_grade(bid, new_grade)
            if bid
            else (stock.expected_price_per_quintal or 2000.0)
        )
        interest.quality_status = "downgraded"
        interest.final_grade = new_grade
        interest.final_price = round(float(new_price_qtl), 2)
        interest.downgrade_reason = reason

        price_kg = round(float(new_price_qtl) / 100.0)
        if farmer_user:
            f_lang = (farmer_user.preferred_language or "ta").lower()
            crop_label = (crop.name_ta or crop.name) if (f_lang == "ta" and crop) else (crop.name if crop else "crop")
            if f_lang == "en":
                sms_msg = f"Your {crop_label} {old_grade} changed to {new_grade}. Price ₹{price_kg}. Accept?"
            else:
                sms_msg = f"உங்கள் {crop_label} {old_grade}-க்கு பதில் {new_grade}. விலை ₹{price_kg}. ஏற்கிறீர்களா?"

            if farmer_user.phone:
                try:
                    get_sms_provider().send_message(farmer_user.phone, sms_msg)
                except Exception:
                    pass

            db.add(
                Notification(
                    user_id=farmer_user.id,
                    title="Grade Update" if f_lang == "en" else "தரம் குறைப்பு தகவல்",
                    message=sms_msg,
                    crop_name=crop.name if crop else None,
                    mandi_name=mandi.name if mandi else None,
                    triggered_price=float(new_price_qtl),
                    status="unread",
                )
            )

        db.flush()
        check_and_flag_excessive_dealer_downgrades(db, dp.id)

    db.commit()
    db.refresh(interest)
    return InterestOut(**serialize_interest(db, interest, "dealer", current_user.preferred_language or "ta"))
