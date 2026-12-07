import json
import logging
import os
import uuid
from typing import Tuple

import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)


def detect_image_mime(data: bytes, content_type: str = "") -> str:
    """Verify actual image magic bytes strictly (JPEG or PNG only)."""
    if len(data) >= 3 and data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if len(data) >= 8 and data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    raise ValueError("INVALID_FILE_TYPE")


def validate_photo_upload(data: bytes, content_type: str = "") -> str:
    if not data:
        raise ValueError("INVALID_FILE_TYPE")
    if len(data) > settings.MAX_STOCK_PHOTO_BYTES:
        raise ValueError("FILE_TOO_LARGE")
    if content_type and content_type.lower() not in {"image/jpeg", "image/jpg", "image/png", "application/octet-stream"}:
        # Still check magic bytes cleanly, reject obviously non-image MIME types
        if not content_type.lower().startswith("image/"):
            raise ValueError("INVALID_FILE_TYPE")
    return detect_image_mime(data, content_type)


def save_stock_photo(stock_id: str, data: bytes, mime_type: str) -> str:
    """
    Persist stock crop photo into object storage when configured (Supabase Storage or Firebase Storage),
    otherwise store in a private non-public backend directory outside any static mount.
    """
    ext = "png" if mime_type == "image/png" else "jpg"
    object_name = f"{stock_id}_{uuid.uuid4().hex[:10]}.{ext}"

    # 1. Persistent Supabase Storage (recommended when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set)
    if settings.SUPABASE_URL and settings.SUPABASE_SERVICE_ROLE_KEY and settings.SUPABASE_STORAGE_BUCKET:
        bucket = settings.SUPABASE_STORAGE_BUCKET.strip("/")
        url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/{bucket}/{object_name}"
        try:
            resp = httpx.post(
                url,
                headers={
                    "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
                    "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
                    "Content-Type": mime_type,
                    "x-upsert": "true",
                },
                content=data,
                timeout=15.0,
            )
            if resp.status_code in (200, 201):
                return f"sb://{bucket}/{object_name}"
            logger.warning("Supabase Storage upload returned %s: %s", resp.status_code, resp.text[:200])
        except Exception as exc:
            logger.warning("Supabase Storage upload failed, falling back: %s", exc)

    # 2. Persistent Firebase Storage / GCS when FIREBASE_SERVICE_ACCOUNT_JSON + FIREBASE_STORAGE_BUCKET are set
    if settings.FIREBASE_SERVICE_ACCOUNT_JSON and settings.FIREBASE_STORAGE_BUCKET:
        try:
            import firebase_admin
            from firebase_admin import credentials, storage

            if not firebase_admin._apps:
                cred_info = json.loads(settings.FIREBASE_SERVICE_ACCOUNT_JSON)
                firebase_admin.initialize_credential = credentials.Certificate(cred_info)
                firebase_admin.initialize_app(
                    firebase_admin.initialize_credential,
                    {"storageBucket": settings.FIREBASE_STORAGE_BUCKET},
                )
            bucket = storage.bucket(settings.FIREBASE_STORAGE_BUCKET)
            blob = bucket.blob(f"stock_photos/{object_name}")
            blob.upload_from_string(data, content_type=mime_type)
            return f"gcs://{settings.FIREBASE_STORAGE_BUCKET}/stock_photos/{object_name}"
        except Exception as exc:
            logger.warning("Firebase Storage upload failed, falling back: %s", exc)

    # 3. Private non-public local fallback (ephemeral on Render free tier unless a persistent volume/object store is configured)
    if settings.ENVIRONMENT.lower() != "development":
        logger.warning(
            "Storing stock photo %s on local disk (%s). Configure SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY + SUPABASE_STORAGE_BUCKET or FIREBASE_STORAGE_BUCKET for persistent storage across container restarts.",
            object_name,
            settings.PHOTO_STORAGE_DIR,
        )

    base_dir = os.path.abspath(settings.PHOTO_STORAGE_DIR)
    os.makedirs(base_dir, exist_ok=True)
    full_path = os.path.abspath(os.path.join(base_dir, object_name))
    if not full_path.startswith(base_dir):
        raise ValueError("INVALID_PATH")
    with open(full_path, "wb") as f:
        f.write(data)
    return f"local://{object_name}"


def load_stock_photo(storage_key: str) -> Tuple[bytes, str]:
    """Retrieve protected crop photo bytes + MIME type from storage."""
    if not storage_key:
        raise FileNotFoundError("Missing photo key")

    mime = "image/png" if storage_key.lower().endswith(".png") else "image/jpeg"

    if storage_key.startswith("sb://"):
        _, rest = storage_key.split("sb://", 1)
        bucket, obj = rest.split("/", 1)
        url = f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/{bucket}/{obj}"
        resp = httpx.get(
            url,
            headers={
                "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
            },
            timeout=15.0,
        )
        if resp.status_code != 200:
            raise FileNotFoundError("Photo not found in Supabase Storage")
        return resp.content, mime

    if storage_key.startswith("gcs://"):
        import firebase_admin
        from firebase_admin import credentials, storage

        _, rest = storage_key.split("gcs://", 1)
        bucket_name, obj = rest.split("/", 1)
        if not firebase_admin._apps and settings.FIREBASE_SERVICE_ACCOUNT_JSON:
            cred_info = json.loads(settings.FIREBASE_SERVICE_ACCOUNT_JSON)
            firebase_admin.initialize_app(credentials.Certificate(cred_info), {"storageBucket": bucket_name})
        blob = storage.bucket(bucket_name).blob(obj)
        if not blob.exists():
            raise FileNotFoundError("Photo not found in Firebase Storage")
        return blob.download_as_bytes(), mime

    if storage_key.startswith("local://"):
        filename = os.path.basename(storage_key.replace("local://", "", 1))
        base_dir = os.path.abspath(settings.PHOTO_STORAGE_DIR)
        full_path = os.path.abspath(os.path.join(base_dir, filename))
        if not full_path.startswith(base_dir) or not os.path.exists(full_path):
            raise FileNotFoundError("Photo file not found")
        with open(full_path, "rb") as f:
            return f.read(), mime

    raise FileNotFoundError("Unsupported storage key")
