from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.security import require_farmer_or_dealer
from app.database import get_db
from app.models.models import Notification, Profile
from app.schemas.schemas import NotificationOut

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("/unread-count")
def get_unread_notification_count(
    current_user: Profile = Depends(require_farmer_or_dealer),
    db: Session = Depends(get_db),
):
    count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.status == "unread")
        .count()
    )
    return {"unread_count": count}


@router.get("", response_model=List[NotificationOut])
def list_my_notifications(
    current_user: Profile = Depends(require_farmer_or_dealer),
    db: Session = Depends(get_db),
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(desc(Notification.created_at))
        .limit(100)
        .all()
    )


@router.patch("/{id}/read", response_model=NotificationOut)
def mark_notification_read(
    id: str,
    current_user: Profile = Depends(require_farmer_or_dealer),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(Notification.id == id, Notification.user_id == current_user.id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")

    notif.status = "read"
    db.commit()
    db.refresh(notif)
    return notif


@router.patch("/read-all")
def mark_all_notifications_read(
    current_user: Profile = Depends(require_farmer_or_dealer),
    db: Session = Depends(get_db),
):
    updated = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.status == "unread")
        .update({"status": "read"})
    )
    db.commit()
    return {"marked_read": updated}
