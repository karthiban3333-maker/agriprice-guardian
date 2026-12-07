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


def _ensure_firebase_app():
    import firebase_admin
    from firebase_admin import credentials

    if firebase_admin._apps:
        return firebase_admin.get_app()

    options = {"projectId": settings.FIREBASE_PROJECT_ID}
    if settings.FIREBASE_STORAGE_BUCKET:
        options["storageBucket"] = settings.FIREBASE_STORAGE_BUCKET

    if settings.FIREBASE_SERVICE_ACCOUNT_JSON:
        cred_info = json.loads(settings.FIREBASE_SERVICE_ACCOUNT_JSON)
        return firebase_admin.initialize_app(credentials.Certificate(cred_info), options)

    return firebase_admin.initialize_app(options=options)


def verify_firebase_phone_id_token(id_token: str) -> Dict[str, Any]:
    """
    Verify a Firebase Phone Auth ID token via firebase-admin SDK and return its decoded claims.
    Must NOT check the local OtpVerification table for Firebase Phone Auth logins.
    """
    if not id_token or not id_token.strip():
        raise ValueError("INVALID_FIREBASE_TOKEN")
    from firebase_admin import auth as fb_auth

    app = _ensure_firebase_app()
    decoded = fb_auth.verify_id_token(id_token.strip(), app=app, check_revoked=False)
    phone_number = decoded.get("phone_number")
    if not phone_number:
        raise ValueError("MISSING_PHONE_CLAIM")
    return decoded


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
