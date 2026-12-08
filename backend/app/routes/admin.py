from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.config import settings
from app.core.security import require_admin
from app.database import get_db
from app.models.models import (
    Profile,
    Crop,
    CropShelfLife,
    Mandi,
    MarketPrice,
    PriceAlert,
    Notification,
    DataImport,
    ReferencePrice,
    DealerProfile,
    BuyBid,
)
from app.schemas.schemas import (
    ProfileOut,
    CropCreate,
    CropUpdate,
    CropOut,
    CropShelfLifeOut,
    CropShelfLifeUpdate,
    MandiCreate,
    MandiUpdate,
    MandiOut,
    ManualPriceCreate,
    PriceVerifyRequest,
    MarketPriceOut,
    ReferencePriceCreate,
    ReferencePriceOut,
    DealerProfileOut,
    DealerStatusUpdateRequest,
    BuyBidOut,
    BidFlagRequest,
)
from app.services.alert_engine import evaluate_alerts_for_price
from app.services.csv_importer import import_prices_from_csv
from app.services.govt_api import sync_agmarknet_prices
from app.routes.anomalies import _run_anomaly_scan, _get_flagged_bids
from app.routes.prices import _to_price_out

router = APIRouter(prefix="/api/admin", tags=["Administrator"])


@router.get("/dashboard")
def admin_dashboard_stats(
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_farmers = db.query(Profile).filter(Profile.role == "farmer").count()
    total_crops = db.query(Crop).count()
    total_mandis = db.query(Mandi).count()
    total_prices = db.query(MarketPrice).count()
    verified_prices = db.query(MarketPrice).filter(MarketPrice.verification_status == "verified").count()
    pending_verification = db.query(MarketPrice).filter(MarketPrice.verification_status == "pending").count()
    active_alerts = db.query(PriceAlert).filter(PriceAlert.is_active.is_(True)).count()
    recent_imports = db.query(DataImport).order_by(desc(DataImport.imported_at)).limit(5).all()
    total_notifications = db.query(Notification).count()

    return {
        "total_farmers": total_farmers,
        "total_crops": total_crops,
        "total_mandis": total_mandis,
        "total_price_records": total_prices,
        "verified_price_records": verified_prices,
        "pending_verification": pending_verification,
        "active_alerts": active_alerts,
        "total_notifications": total_notifications,
        "recent_imports": [
            {
                "id": imp.id,
                "source": imp.source,
                "file_name": imp.file_name,
                "total_rows": imp.total_rows,
                "records_imported": imp.records_imported,
                "records_rejected": imp.records_rejected,
                "duplicate_records": imp.duplicate_records,
                "verification_required": imp.verification_required,
                "status": imp.status,
                "imported_at": imp.imported_at.isoformat(),
            }
            for imp in recent_imports
        ],
    }


@router.get("/farmers", response_model=List[ProfileOut])
def list_farmers(
    search: Optional[str] = None,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Profile).filter(Profile.role == "farmer")
    if search:
        s = f"%{search.strip()}%"
        q = q.filter(
            Profile.full_name.ilike(s)
            | Profile.email.ilike(s)
            | Profile.district.ilike(s)
            | Profile.village.ilike(s)
        )
    return q.order_by(desc(Profile.created_at)).all()


@router.patch("/farmers/{id}/status", response_model=ProfileOut)
def toggle_farmer_status(
    id: str,
    is_active: bool,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    farmer = db.query(Profile).filter(Profile.id == id, Profile.role == "farmer").first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer account not found.")
    farmer.is_active = is_active
    db.commit()
    db.refresh(farmer)
    return farmer


@router.post("/crops", response_model=CropOut, status_code=status.HTTP_201_CREATED)
def create_crop(
    payload: CropCreate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    existing = db.query(Crop).filter(Crop.name == payload.name, Crop.variety == payload.variety).first()
    if existing:
        raise HTTPException(status_code=400, detail="Crop with this name and variety already exists.")
    crop = Crop(**payload.model_dump())
    db.add(crop)
    db.commit()
    db.refresh(crop)
    return crop


@router.put("/crops/{id}/shelf-life", response_model=CropShelfLifeOut)
def update_crop_shelf_life(
    id: str,
    payload: CropShelfLifeUpdate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    sl = db.query(CropShelfLife).filter(CropShelfLife.crop_id == id).first()
    if sl:
        sl.shelf_life_days = payload.shelf_life_days
        sl.spoilage_rate_per_day = payload.spoilage_rate_per_day
        if payload.notes is not None:
            sl.notes = payload.notes
        sl.updated_at = datetime.utcnow()
    else:
        sl = CropShelfLife(
            crop_id=id,
            shelf_life_days=payload.shelf_life_days,
            spoilage_rate_per_day=payload.spoilage_rate_per_day,
            notes=payload.notes or "Assumption – editable by admin",
        )
        db.add(sl)
    db.commit()
    db.refresh(sl)
    return sl


@router.patch("/crops/{id}", response_model=CropOut)
def update_crop(
    id: str,
    payload: CropUpdate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(crop, k, v)
    db.commit()
    db.refresh(crop)
    return crop


@router.put("/crops/{id}/shelf-life", response_model=CropShelfLifeOut)
def update_crop_shelf_life(
    id: str,
    payload: CropShelfLifeUpdate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    sl = db.query(CropShelfLife).filter(CropShelfLife.crop_id == id).first()
    if sl:
        sl.shelf_life_days = payload.shelf_life_days
        sl.spoilage_rate_per_day = payload.spoilage_rate_per_day
        if payload.notes is not None:
            sl.notes = payload.notes
        sl.updated_at = datetime.utcnow()
    else:
        sl = CropShelfLife(
            crop_id=id,
            shelf_life_days=payload.shelf_life_days,
            spoilage_rate_per_day=payload.spoilage_rate_per_day,
            notes=payload.notes or "Assumption – editable by admin",
        )
        db.add(sl)
    db.commit()
    db.refresh(sl)
    return sl


@router.post("/mandis", response_model=MandiOut, status_code=status.HTTP_201_CREATED)
def create_mandi(
    payload: MandiCreate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(Mandi)
        .filter(Mandi.name == payload.name, Mandi.district == payload.district, Mandi.state == payload.state)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Mandi already exists in this district and state.")
    mandi = Mandi(**payload.model_dump())
    db.add(mandi)
    db.commit()
    db.refresh(mandi)
    return mandi


@router.patch("/mandis/{id}", response_model=MandiOut)
def update_mandi(
    id: str,
    payload: MandiUpdate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    mandi = db.query(Mandi).filter(Mandi.id == id).first()
    if not mandi:
        raise HTTPException(status_code=404, detail="Mandi not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        if k == "contact_phone":
            v = (v or "").strip() or None
        setattr(mandi, k, v)
    db.commit()
    db.refresh(mandi)
    return mandi


@router.delete("/mandis/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_mandi(
    id: str,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    mandi = db.query(Mandi).filter(Mandi.id == id).first()
    if not mandi:
        raise HTTPException(status_code=404, detail="Mandi not found.")
    linked_dealers = db.query(DealerProfile).filter(DealerProfile.mandi_id == id).count()
    if linked_dealers > 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete mandi while registered dealers are linked to it. Deactivate it instead.",
        )
    db.delete(mandi)
    db.commit()
    return None


@router.get("/prices", response_model=List[MarketPriceOut])
def admin_list_prices(
    verification_status: Optional[str] = None,
    crop_id: Optional[str] = None,
    mandi_id: Optional[str] = None,
    limit: int = Query(150, ge=1, le=500),
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = (
        db.query(MarketPrice, Crop, Mandi)
        .join(Crop, MarketPrice.crop_id == Crop.id)
        .join(Mandi, MarketPrice.mandi_id == Mandi.id)
    )
    if verification_status:
        q = q.filter(MarketPrice.verification_status == verification_status)
    if crop_id:
        q = q.filter(MarketPrice.crop_id == crop_id)
    if mandi_id:
        q = q.filter(MarketPrice.mandi_id == mandi_id)

    rows = q.order_by(desc(MarketPrice.price_date), desc(MarketPrice.fetched_at)).limit(limit).all()
    return [_to_price_out(mp, crop, mandi) for mp, crop, mandi in rows]


@router.post("/prices", status_code=status.HTTP_201_CREATED)
def admin_create_manual_price(
    payload: ManualPriceCreate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == payload.mandi_id).first()
    if not crop or not mandi:
        raise HTTPException(status_code=404, detail="Crop or Mandi not found.")
    if payload.min_price > payload.max_price:
        raise HTTPException(status_code=400, detail="min_price cannot exceed max_price.")

    dup = (
        db.query(MarketPrice)
        .filter(
            MarketPrice.crop_id == payload.crop_id,
            MarketPrice.mandi_id == payload.mandi_id,
            MarketPrice.variety == payload.variety,
            MarketPrice.price_date == payload.price_date,
            MarketPrice.source == payload.source,
        )
        .first()
    )
    if dup:
        raise HTTPException(status_code=400, detail="Duplicate market price record already exists for this date and source.")

    mp = MarketPrice(
        crop_id=payload.crop_id,
        mandi_id=payload.mandi_id,
        variety=payload.variety,
        min_price=payload.min_price,
        max_price=payload.max_price,
        modal_price=payload.modal_price,
        arrival_quantity=payload.arrival_quantity,
        price_date=payload.price_date,
        source=payload.source,
        data_category=payload.data_category,
        fetched_at=datetime.utcnow(),
        verification_status=payload.verification_status,
        audit_note=f"Added manually by admin {current_admin.email}",
    )
    db.add(mp)
    db.commit()
    db.refresh(mp)

    triggered = []
    if mp.verification_status == "verified":
        triggered = evaluate_alerts_for_price(db, mp)

    return {
        "price": _to_price_out(mp, crop, mandi),
        "alerts_triggered": len(triggered),
    }


@router.post("/prices/import")
async def admin_import_csv(
    file: UploadFile = File(...),
    source: str = Form("Admin CSV Import"),
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are accepted.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")
    if len(content) > settings.MAX_CSV_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="CSV file exceeds maximum allowed size (5 MB).")

    try:
        summary = import_prices_from_csv(
            db=db,
            file_bytes=content,
            file_name=file.filename,
            imported_by_id=current_admin.id,
            default_source=source,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return summary


@router.post("/prices/sync-agmarknet")
async def admin_sync_agmarknet(
    state: str = "Tamil Nadu",
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return await sync_agmarknet_prices(db=db, imported_by_id=current_admin.id, state=state)


@router.patch("/prices/{id}/verify")
def verify_or_correct_price(
    id: str,
    payload: PriceVerifyRequest,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    mp = db.query(MarketPrice).filter(MarketPrice.id == id).first()
    if not mp:
        raise HTTPException(status_code=404, detail="Market price record not found.")

    audit_parts = []
    if payload.min_price is not None and payload.min_price != mp.min_price:
        audit_parts.append(f"min {mp.min_price}->{payload.min_price}")
        mp.min_price = payload.min_price
    if payload.max_price is not None and payload.max_price != mp.max_price:
        audit_parts.append(f"max {mp.max_price}->{payload.max_price}")
        mp.max_price = payload.max_price
    if payload.modal_price is not None and payload.modal_price != mp.modal_price:
        audit_parts.append(f"modal {mp.modal_price}->{payload.modal_price}")
        mp.modal_price = payload.modal_price

    if mp.min_price > mp.max_price:
        raise HTTPException(status_code=400, detail="Corrected min_price cannot exceed max_price.")

    mp.verification_status = payload.verification_status
    trail = f"[{datetime.utcnow().strftime('%Y-%m-%d %H:%M')} by {current_admin.email}: status={payload.verification_status}"
    if audit_parts:
        trail += ", edits: " + ", ".join(audit_parts)
    if payload.audit_note:
        trail += f", note: {payload.audit_note}"
    trail += "]"
    mp.audit_note = f"{mp.audit_note + ' | ' if mp.audit_note else ''}{trail}"

    db.commit()
    db.refresh(mp)

    triggered = []
    if mp.verification_status == "verified":
        triggered = evaluate_alerts_for_price(db, mp)

    crop = db.query(Crop).filter(Crop.id == mp.crop_id).first()
    mandi = db.query(Mandi).filter(Mandi.id == mp.mandi_id).first()
    return {
        "price": _to_price_out(mp, crop, mandi),
        "alerts_triggered": len(triggered),
    }


@router.get("/imports")
def list_data_imports(
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(DataImport).order_by(desc(DataImport.imported_at)).limit(50).all()
    return [
        {
            "id": r.id,
            "source": r.source,
            "file_name": r.file_name,
            "total_rows": r.total_rows,
            "records_imported": r.records_imported,
            "records_rejected": r.records_rejected,
            "duplicate_records": r.duplicate_records,
            "verification_required": r.verification_required,
            "status": r.status,
            "imported_at": r.imported_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/anomalies")
def admin_anomalies(
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    items = _run_anomaly_scan(db)
    flagged_bids = _get_flagged_bids(db)
    return {
        "total_analyzed": len(items),
        "oversupply_warnings_count": sum(1 for x in items if x["is_oversupply_warning"]),
        "flagged_bids_count": len(flagged_bids),
        "flagged_bids": flagged_bids,
        "anomalies": items,
    }


@router.get("/alerts")
def admin_monitor_alerts(
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    alerts = db.query(PriceAlert).order_by(desc(PriceAlert.created_at)).limit(100).all()
    notifications = db.query(Notification).order_by(desc(Notification.created_at)).limit(100).all()

    alert_list = []
    for a in alerts:
        farmer = db.query(Profile).filter(Profile.id == a.user_id).first()
        crop = db.query(Crop).filter(Crop.id == a.crop_id).first()
        mandi = db.query(Mandi).filter(Mandi.id == a.mandi_id).first() if a.mandi_id else None
        alert_list.append(
            {
                "id": a.id,
                "farmer_name": farmer.full_name if farmer else "Unknown",
                "farmer_email": farmer.email if farmer else "",
                "crop_name": crop.name if crop else "",
                "mandi_name": mandi.name if mandi else "All Markets",
                "target_price": a.target_price,
                "condition": a.condition,
                "is_active": a.is_active,
                "created_at": a.created_at.isoformat(),
            }
        )

    notif_list = [
        {
            "id": n.id,
            "user_id": n.user_id,
            "title": n.title,
            "message": n.message,
            "crop_name": n.crop_name,
            "mandi_name": n.mandi_name,
            "triggered_price": n.triggered_price,
            "status": n.status,
            "sent_at": n.sent_at.isoformat(),
        }
        for n in notifications
    ]
    return {"alerts": alert_list, "recent_notifications": notif_list}


@router.get("/reference-prices", response_model=List[ReferencePriceOut])
def admin_list_reference_prices(
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(ReferencePrice, Crop).join(Crop, ReferencePrice.crop_id == Crop.id).order_by(desc(ReferencePrice.created_at)).all()
    return [
        ReferencePriceOut(
            id=rp.id,
            crop_id=rp.crop_id,
            crop_name=c.name,
            reference_type=rp.reference_type,
            price_inr_per_quintal=rp.price_inr_per_quintal,
            source_name=rp.source_name,
            source_url=rp.source_url,
            effective_from=rp.effective_from,
            created_at=rp.created_at,
        )
        for rp, c in rows
    ]


@router.post("/reference-prices", response_model=ReferencePriceOut, status_code=status.HTTP_201_CREATED)
def admin_create_reference_price(
    payload: ReferencePriceCreate,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == payload.crop_id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop not found.")
    rp = ReferencePrice(**payload.model_dump())
    db.add(rp)
    db.commit()
    db.refresh(rp)
    return ReferencePriceOut(
        id=rp.id,
        crop_id=rp.crop_id,
        crop_name=crop.name,
        reference_type=rp.reference_type,
        price_inr_per_quintal=rp.price_inr_per_quintal,
        source_name=rp.source_name,
        source_url=rp.source_url,
        effective_from=rp.effective_from,
        created_at=rp.created_at,
    )


@router.delete("/reference-prices/{id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_reference_price(
    id: str,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rp = db.query(ReferencePrice).filter(ReferencePrice.id == id).first()
    if not rp:
        raise HTTPException(status_code=404, detail="Reference price not found.")
    db.delete(rp)
    db.commit()
    return None


@router.get("/dealers", response_model=List[DealerProfileOut])
def admin_list_dealers(
    status_filter: Optional[str] = Query(None, alias="status"),
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(DealerProfile)
    if status_filter:
        q = q.filter(DealerProfile.status == status_filter)
    rows = q.order_by(desc(DealerProfile.created_at)).all()
    out = []
    for dp in rows:
        mandi = db.query(Mandi).filter(Mandi.id == dp.mandi_id).first()
        owner = db.query(Profile).filter(Profile.id == dp.user_id).first()
        out.append(
            DealerProfileOut(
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
        )
    return out


@router.patch("/dealers/{id}/status", response_model=DealerProfileOut)
def admin_update_dealer_status(
    id: str,
    payload: DealerStatusUpdateRequest,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    dp = db.query(DealerProfile).filter(DealerProfile.id == id).first()
    if not dp:
        raise HTTPException(status_code=404, detail="Dealer profile not found.")
    dp.status = payload.status
    db.add(
        Notification(
            user_id=dp.user_id,
            title=f"Dealer account {payload.status}",
            message=f"Your Mandi Dealer application for {dp.business_name} has been {payload.status} by Administrator.",
            status="unread",
        )
    )
    db.commit()
    db.refresh(dp)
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


@router.get("/bids", response_model=List[BuyBidOut])
def admin_list_bids(
    flagged_only: bool = Query(False),
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(BuyBid)
    if flagged_only:
        q = q.filter(BuyBid.is_flagged.is_(True))
    rows = q.order_by(desc(BuyBid.created_at)).limit(100).all()
    out = []
    for bid in rows:
        crop = db.query(Crop).filter(Crop.id == bid.crop_id).first()
        out.append(
            BuyBidOut(
                id=bid.id,
                dealer_id=bid.dealer_id,
                crop_id=bid.crop_id,
                crop_name=crop.name if crop else None,
                crop_name_ta=crop.name_ta if crop else None,
                variety=crop.variety if crop else None,
                price_per_quintal=bid.price_per_quintal,
                price_per_kg=round(bid.price_per_quintal / 100.0, 2),
                min_qty_kg=bid.min_qty_kg,
                max_qty_kg=bid.max_qty_kg,
                valid_until=bid.valid_until,
                is_active=bid.is_active,
                is_demo=bid.is_demo,
                is_flagged=bid.is_flagged,
                flag_reason=bid.flag_reason,
                created_at=bid.created_at,
            )
        )
    return out


@router.patch("/bids/{id}/flag", response_model=BuyBidOut)
def admin_flag_bid(
    id: str,
    payload: BidFlagRequest,
    current_admin: Profile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    bid = db.query(BuyBid).filter(BuyBid.id == id).first()
    if not bid:
        raise HTTPException(status_code=404, detail="Buy bid not found.")
    bid.is_flagged = payload.is_flagged
    bid.flag_reason = payload.flag_reason.strip() if payload.flag_reason else ("Flagged by Administrator" if payload.is_flagged else None)
    if payload.is_flagged:
        bid.is_active = False
    db.commit()
    db.refresh(bid)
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
        min_qty_kg=bid.min_qty_kg,
        max_qty_kg=bid.max_qty_kg,
        valid_until=bid.valid_until,
        is_active=bid.is_active,
        is_demo=bid.is_demo,
        is_flagged=bid.is_flagged,
        flag_reason=bid.flag_reason,
        created_at=bid.created_at,
    )
