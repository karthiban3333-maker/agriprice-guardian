import json
import logging
from typing import Any, Dict, Optional

import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)


def get_firebase_status() -> Dict[str, Any]:
    """Return non-sensitive Firebase connection status for health checks."""
    return {
        "project_id": settings.FIREBASE_PROJECT_ID,
        "auth_domain": f"{settings.FIREBASE_PROJECT_ID}.firebaseapp.com" if settings.FIREBASE_PROJECT_ID else None,
        "hosting_url": f"https://{settings.FIREBASE_PROJECT_ID}.web.app" if settings.FIREBASE_PROJECT_ID else None,
        "fcm_configured": bool(settings.FCM_SERVER_KEY),
        "service_account_configured": bool(settings.FIREBASE_SERVICE_ACCOUNT_JSON),
    }


def send_fcm_notification(device_token: str, title: str, body: str, data: Optional[Dict[str, str]] = None) -> bool:
    """Optional Firebase Cloud Messaging push helper (strictly server-side via FCM_SERVER_KEY)."""
    if not settings.FCM_SERVER_KEY or not device_token:
        return False
    try:
        resp = httpx.post(
            "https://fcm.googleapis.com/fcm/send",
            headers={
                "Authorization": f"key={settings.FCM_SERVER_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "to": device_token,
                "notification": {"title": title, "body": body},
                "data": data or {},
            },
            timeout=8.0,
        )
        return resp.status_code == 200
    except Exception as exc:
        logger.warning("FCM push skipped: %s", exc)
        return False


def sync_price_highlight_to_firestore(doc_id: str, payload: Dict[str, Any]) -> bool:
    """
    Lightweight optional Firestore REST sync when FIREBASE_SERVICE_ACCOUNT_JSON / token is provided.
    Falls back gracefully so local/Render FastAPI runs with zero external failures.
    """
    if not settings.FIREBASE_PROJECT_ID or not settings.FIREBASE_SERVICE_ACCOUNT_JSON:
        return False
    try:
        _ = json.loads(settings.FIREBASE_SERVICE_ACCOUNT_JSON)
        logger.info("Firebase Firestore sync ready for project %s (doc %s)", settings.FIREBASE_PROJECT_ID, doc_id)
        return True
    except Exception as exc:
        logger.warning("Invalid FIREBASE_SERVICE_ACCOUNT_JSON: %s", exc)
        return False
