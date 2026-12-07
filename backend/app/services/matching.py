from datetime import datetime, time, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

from app.models.models import (
    BuyBid,
    Crop,
    CropShelfLife,
    DealerProfile,
    FarmerStock,
    Interest,
    Mandi,
    MarketPrice,
    Profile,
    TransportCost,
)
from app.services.geo import estimate_default_transport_cost, haversine_km
from app.services.sms_provider import get_sms_provider

GRADE_RANK = {"A": 3, "B": 2, "C": 1}


def grade_matches(stock_grade: Optional[str], bid_grade: Optional[str]) -> bool:
    """Return True if farmer stock grade meets the dealer bid's minimum grade requirement (A > B > C)."""
    wanted = (bid_grade or "ANY").upper()
    if wanted == "ANY":
        return True
    have = (stock_grade or "B").upper()
    return GRADE_RANK.get(have, 2) >= GRADE_RANK.get(wanted, 1)


def resolve_bid_price_for_grade(bid: BuyBid, stock_grade: Optional[str]) -> float:
    """Return grade-specific bid price (price_a/b/c) when provided, else fall back to price_per_quintal."""
    g = (stock_grade or "B").upper()
    if g == "A" and getattr(bid, "price_a", None):
        return round(float(bid.price_a), 2)
    if g == "B" and getattr(bid, "price_b", None):
        return round(float(bid.price_b), 2)
    if g == "C" and getattr(bid, "price_c", None):
        return round(float(bid.price_c), 2)
    return round(float(bid.price_per_quintal), 2)


def compute_farmer_grade_accuracy_label(db: Session, farmer_user_id: str, viewer_lang: str = "ta") -> str:
    """
    Compute hidden farmer grade-accuracy ratio from confirmed vs accepted downgrades
    and expose ONLY a qualitative label to dealers (never raw score/numbers).
    """
    stock_ids = [s.id for s in db.query(FarmerStock.id).filter(FarmerStock.user_id == farmer_user_id).all()]
    if not stock_ids:
        return "புதிய விவசாயி" if viewer_lang == "ta" else "New farmer"

    rows = (
        db.query(Interest.quality_status)
        .filter(
            Interest.farmer_stock_id.in_(stock_ids),
            Interest.quality_status.in_(["confirmed", "farmer_accepted"]),
        )
        .all()
    )
    if not rows:
        return "புதிய விவசாயி" if viewer_lang == "ta" else "New farmer"

    confirmed_count = sum(1 for (qs,) in rows if qs == "confirmed")
    ratio = confirmed_count / len(rows)
    if ratio >= 0.75:
        return "வழக்கமாக சரியானது" if viewer_lang == "ta" else "Usually accurate"
    if ratio >= 0.45:
        return "பெரும்பாலும் சரியானது" if viewer_lang == "ta" else "Mostly accurate"
    return "தரம் சரிபார்க்கவும்" if viewer_lang == "ta" else "Check grade carefully"


def check_and_flag_excessive_dealer_downgrades(db: Session, dealer_id: str) -> bool:
    """Flag dealer's active bids in Admin anomalies if dealer downgrades >= 60% across 3+ checks."""
    checked = (
        db.query(Interest.quality_status)
        .filter(
            Interest.dealer_id == dealer_id,
            Interest.quality_status.in_(["confirmed", "downgraded", "farmer_accepted", "farmer_rejected"]),
        )
        .all()
    )
    total = len(checked)
    if total < 3:
        return False
    downgraded = sum(1 for (qs,) in checked if qs in ("downgraded", "farmer_accepted", "farmer_rejected"))
    if downgraded / total < 0.6:
        return False

    reason = f"High downgrade rate ({downgraded}/{total} lots downgraded)"
    bids = db.query(BuyBid).filter(BuyBid.dealer_id == dealer_id, BuyBid.is_active.is_(True)).all()
    flagged_any = False
    for b in bids:
        if not b.is_flagged:
            b.is_flagged = True
            b.flag_reason = reason
            flagged_any = True
    return flagged_any


def assign_interest_token_and_notify(db: Session, interest: Interest) -> None:
    """Set sequential daily token_no, next morning IST slot (6-8 AM), and notify farmer via SMSProvider."""
    now_ist = datetime.utcnow() + timedelta(hours=5, minutes=30)
    slot_date = (now_ist + timedelta(days=1)).date()
    slot_label = "6-8 AM"

    max_tok = (
        db.query(func.max(Interest.token_no))
        .filter(
            Interest.dealer_id == interest.dealer_id,
            Interest.slot_date == slot_date,
            Interest.status == "accepted",
        )
        .scalar()
    )
    interest.token_no = int(max_tok or 0) + 1
    interest.slot_date = slot_date
    interest.slot_label = slot_label

    stock = db.query(FarmerStock).filter(FarmerStock.id == interest.farmer_stock_id).first()
    farmer_user = db.query(Profile).filter(Profile.id == stock.user_id).first() if stock else None
    dealer = db.query(DealerProfile).filter(DealerProfile.id == interest.dealer_id).first() if interest.dealer_id else None
    mandi = db.query(Mandi).filter(Mandi.id == dealer.mandi_id).first() if dealer else None
    mandi_name = mandi.name if mandi else (dealer.business_name if dealer else "Mandi")

    if farmer_user and farmer_user.phone:
        lang = (farmer_user.preferred_language or "ta").lower()
        if lang == "en":
            msg = f"Accepted! {mandi_name}, {slot_date.isoformat()}, {slot_label}, Token {interest.token_no}"
        else:
            msg = f"ஏற்கப்பட்டது! {mandi_name}, {slot_date.isoformat()}, {slot_label}, டோக்கன் {interest.token_no}"
        try:
            get_sms_provider().send_message(farmer_user.phone, msg)
        except Exception:
            pass


def default_eod_valid_until() -> datetime:
    """Default bid expiry is end of today (23:59:59 UTC/local naive)."""
    today = datetime.utcnow().date()
    return datetime.combine(today, time(23, 59, 59))


def expire_stale_bids(db: Session) -> int:
    """Deactivate expired BuyBids and mark linked pending Interests as expired."""
    now = datetime.utcnow()
    stale_bids = (
        db.query(BuyBid)
        .filter(BuyBid.is_active.is_(True), BuyBid.valid_until < now)
        .all()
    )
    if not stale_bids:
        return 0

    stale_ids = []
    for bid in stale_bids:
        bid.is_active = False
        stale_ids.append(bid.id)

    if stale_ids:
        (
            db.query(Interest)
            .filter(Interest.bid_id.in_(stale_ids), Interest.status == "pending")
            .update({"status": "expired", "updated_at": now}, synchronize_session=False)
        )
    db.commit()
    return len(stale_ids)


def mask_farmer_name(full_name: str) -> str:
    """Shorten farmer display name before an interest is accepted (e.g., 'Karthik S.')."""
    parts = [p for p in (full_name or "Farmer").strip().split() if p]
    if not parts:
        return "Farmer"
    if len(parts) == 1:
        return parts[0]
    return f"{parts[0]} {parts[1][0].upper()}."


def resolve_transport_per_quintal(
    db: Session,
    farmer_profile: Profile,
    mandi: Mandi,
) -> tuple[float, float]:
    lat = farmer_profile.latitude if farmer_profile.latitude is not None else 11.0168
    lng = farmer_profile.longitude if farmer_profile.longitude is not None else 76.9558
    distance_km = round(haversine_km(lat, lng, mandi.latitude, mandi.longitude), 1)
    custom = (
        db.query(TransportCost)
        .filter(TransportCost.user_id == farmer_profile.id, TransportCost.mandi_id == mandi.id)
        .first()
    )
    if custom:
        total_custom = float(custom.transport_cost_per_quintal or 0.0) + float(custom.other_cost_per_quintal or 0.0)
        return distance_km, round(total_custom, 2)
    return distance_km, round(estimate_default_transport_cost(distance_km), 2)


def get_latest_verified_modal_price(
    db: Session,
    crop_id: str,
    mandi_id: Optional[str] = None,
) -> Optional[float]:
    q = db.query(MarketPrice).filter(
        MarketPrice.crop_id == crop_id,
        MarketPrice.verification_status == "verified",
    )
    if mandi_id:
        specific = q.filter(MarketPrice.mandi_id == mandi_id).order_by(desc(MarketPrice.price_date)).first()
        if specific:
            return round(float(specific.modal_price), 2)
    latest = q.order_by(desc(MarketPrice.price_date)).first()
    return round(float(latest.modal_price), 2) if latest else None


def compute_bid_net_return(
    db: Session,
    stock: FarmerStock,
    farmer_profile: Profile,
    bid: BuyBid,
    mandi: Mandi,
    crop: Crop,
) -> dict:
    qty_qtl = round(float(stock.quantity_kg) / 100.0, 2)
    distance_km, transport_per_qtl = resolve_transport_per_quintal(db, farmer_profile, mandi)

    eff_price = resolve_bid_price_for_grade(bid, getattr(stock, "grade", "B"))
    shelf = db.query(CropShelfLife).filter(CropShelfLife.crop_id == crop.id).first()
    spoilage_rate = float(shelf.spoilage_rate_per_day) if shelf else 0.04
    # Transit handling fraction proportional to travel distance (0.25 day min per 100 km)
    transit_fraction_days = round(max(0.15, distance_km / 100.0), 3)
    spoilage_per_qtl = round(eff_price * spoilage_rate * transit_fraction_days, 2)

    gross_total = round(eff_price * qty_qtl, 2)
    transport_total = round(transport_per_qtl * qty_qtl, 2)
    spoilage_total = round(spoilage_per_qtl * qty_qtl, 2)
    net_total = round(gross_total - transport_total - spoilage_total, 2)
    net_per_qtl = round(net_total / qty_qtl, 2) if qty_qtl > 0 else 0.0

    ref_modal = get_latest_verified_modal_price(db, crop.id, mandi.id)
    vs_market_per_qtl = round(eff_price - ref_modal, 2) if ref_modal is not None else None

    hours_ago = max(0, int((datetime.utcnow() - bid.created_at).total_seconds() // 3600))

    return {
        "distance_km": distance_km,
        "quantity_quintals": qty_qtl,
        "transport_per_quintal": transport_per_qtl,
        "transport_total": transport_total,
        "spoilage_per_quintal": spoilage_per_qtl,
        "spoilage_total": spoilage_total,
        "gross_total": gross_total,
        "estimated_net_return": net_total,
        "net_per_quintal": net_per_qtl,
        "reference_modal_price": ref_modal,
        "vs_market_per_quintal": vs_market_per_qtl,
        "posted_hours_ago": hours_ago,
    }


def serialize_interest(db: Session, interest: Interest, viewer_role: str, viewer_lang: str = "ta") -> dict:
    stock = db.query(FarmerStock).filter(FarmerStock.id == interest.farmer_stock_id).first()
    farmer_user = db.query(Profile).filter(Profile.id == stock.user_id).first() if stock else None
    crop = db.query(Crop).filter(Crop.id == stock.crop_id).first() if stock else None

    bid = db.query(BuyBid).filter(BuyBid.id == interest.bid_id).first() if interest.bid_id else None
    dealer_id = interest.dealer_id or (bid.dealer_id if bid else None)
    dealer = db.query(DealerProfile).filter(DealerProfile.id == dealer_id).first() if dealer_id else None
    dealer_user = db.query(Profile).filter(Profile.id == dealer.user_id).first() if dealer else None
    mandi = db.query(Mandi).filter(Mandi.id == dealer.mandi_id).first() if dealer else None

    accepted = interest.status == "accepted"
    counterparty_phone = None
    if accepted:
        if viewer_role == "farmer" and dealer_user:
            counterparty_phone = dealer_user.phone
        elif viewer_role == "dealer" and farmer_user:
            counterparty_phone = farmer_user.phone

    farmer_display = (
        farmer_user.full_name
        if (accepted and farmer_user)
        else (mask_farmer_name(farmer_user.full_name) if farmer_user else "Farmer")
    )

    farmer_grade = getattr(stock, "grade", "B") if stock else "B"
    eff_price = None
    if getattr(interest, "final_price", None) is not None:
        eff_price = float(interest.final_price)
    elif bid:
        eff_price = resolve_bid_price_for_grade(bid, farmer_grade)
    elif stock and stock.expected_price_per_quintal is not None:
        eff_price = float(stock.expected_price_per_quintal)

    has_photo = bool(stock and getattr(stock, "photo_path", None))
    accuracy_label = (
        compute_farmer_grade_accuracy_label(db, farmer_user.id, viewer_lang)
        if (viewer_role == "dealer" and farmer_user)
        else None
    )

    return {
        "id": interest.id,
        "farmer_stock_id": interest.farmer_stock_id,
        "bid_id": interest.bid_id,
        "dealer_id": dealer_id,
        "initiator": interest.initiator,
        "status": interest.status,
        "quality_status": getattr(interest, "quality_status", "pending") or "pending",
        "final_grade": getattr(interest, "final_grade", None),
        "final_price": getattr(interest, "final_price", None),
        "final_price_per_kg": round(interest.final_price / 100.0, 2) if getattr(interest, "final_price", None) else None,
        "downgrade_reason": getattr(interest, "downgrade_reason", None),
        "farmer_grade": farmer_grade,
        "farmer_grade_accuracy_label": accuracy_label,
        "has_photo": has_photo,
        "photo_url": f"/api/stock/{stock.id}/photo" if (has_photo and stock) else None,
        "crop_id": crop.id if crop else None,
        "note": interest.note,
        "crop_name": crop.name if crop else "Crop",
        "crop_name_ta": crop.name_ta if crop else None,
        "quantity_kg": stock.quantity_kg if stock else 0.0,
        "price_per_quintal": eff_price,
        "mandi_name": mandi.name if mandi else None,
        "dealer_business_name": dealer.business_name if dealer else None,
        "farmer_display_name": farmer_display,
        "farmer_district": farmer_user.district if farmer_user else None,
        "farmer_village": farmer_user.village if farmer_user else None,
        "counterparty_phone": counterparty_phone,
        "token_no": interest.token_no if accepted else None,
        "slot_date": interest.slot_date if accepted else None,
        "slot_label": interest.slot_label if accepted else None,
        "pickup_place": mandi.name if mandi else None,
        "created_at": interest.created_at,
        "updated_at": interest.updated_at,
    }
