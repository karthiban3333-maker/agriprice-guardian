import logging
import secrets
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

from app.core.config import settings
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_token,
    get_current_user,
    security_scheme,
)
from app.database import get_db
from app.models.models import Profile, OtpVerification
from app.schemas.schemas import (
    RegisterRequest,
    LoginRequest,
    AuthResponse,
    ProfileOut,
    ProfileUpdateRequest,
    GuestAuthRequest,
    OtpSendRequest,
    OtpVerifyRequest,
    FirebasePhoneAuthRequest,
    PinSetRequest,
    PinLoginRequest,
)
from app.services.firebase_bridge import verify_firebase_phone_id_token
from app.services.sms_provider import get_sms_provider, normalize_phone

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> Optional[Profile]:
    if not credentials or not credentials.credentials:
        return None
    try:
        payload = decode_token(credentials.credentials)
        user_id = payload.get("sub")
        if not user_id:
            return None
        return db.query(Profile).filter(Profile.id == user_id).first()
    except HTTPException:
        return None


@router.post("/guest", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def create_guest_session(payload: GuestAuthRequest, db: Session = Depends(get_db)):
    user = Profile(
        email=None,
        phone=None,
        password_hash=None,
        full_name=(payload.full_name or "Guest Farmer").strip(),
        role="farmer",
        is_guest=True,
        district=payload.district.strip() or "Coimbatore",
        village=payload.village.strip() if payload.village else None,
        preferred_language=payload.preferred_language,
        latitude=payload.latitude if payload.latitude is not None else 11.0168,
        longitude=payload.longitude if payload.longitude is not None else 76.9558,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, None, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


def issue_and_send_otp(db: Session, phone: str, purpose: str = "login") -> dict:
    try:
        norm_phone = normalize_phone(phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    now = datetime.utcnow()
    window_start = now - timedelta(minutes=settings.OTP_RATE_WINDOW_MINUTES)
    recent_count = (
        db.query(OtpVerification)
        .filter(OtpVerification.phone == norm_phone, OtpVerification.created_at >= window_start)
        .count()
    )
    if recent_count >= settings.OTP_RATE_LIMIT_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many OTP requests. Please wait {settings.OTP_RATE_WINDOW_MINUTES} minutes before retrying.",
        )

    code = settings.DEMO_OTP.strip() if settings.DEMO_OTP.strip() else f"{secrets.randbelow(900000) + 100000}"
    record = OtpVerification(
        phone=norm_phone,
        otp_hash=hash_password(code),
        purpose=purpose,
        attempts=0,
        used=False,
        expires_at=now + timedelta(minutes=settings.OTP_EXPIRY_MINUTES),
    )
    db.add(record)
    db.commit()

    provider = get_sms_provider()
    try:
        delivery = provider.send_otp(norm_phone, code)
    except Exception as exc:
        logger.error("OTP delivery failed for %s via %s: %s", norm_phone, settings.SMS_PROVIDER, exc)
        # Do not consume the rate-limit window when the SMS provider fails to send
        db.delete(record)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "SMS_DELIVERY_FAILED",
                "message": "Could not deliver OTP SMS right now. Please try again in a moment.",
            },
        )

    resp = {
        "sent": True,
        "phone": norm_phone,
        "expires_in_seconds": settings.OTP_EXPIRY_MINUTES * 60,
        "provider": delivery.get("provider", "console"),
    }
    if settings.DEMO_OTP.strip():
        resp["demo_mode"] = True
        resp["demo_otp"] = settings.DEMO_OTP.strip()
    return resp


def verify_phone_otp_record(db: Session, phone: str, otp: str) -> str:
    try:
        norm_phone = normalize_phone(phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    now = datetime.utcnow()
    record = (
        db.query(OtpVerification)
        .filter(OtpVerification.phone == norm_phone, OtpVerification.used.is_(False))
        .order_by(OtpVerification.created_at.desc())
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No active OTP found. Please request a new OTP.")
    if record.expires_at < now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP has expired. Please request a new OTP.")
    if record.attempts >= settings.OTP_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum OTP attempts exceeded. Please request a new OTP.",
        )

    cleaned_otp = otp.strip()
    demo_code = settings.DEMO_OTP.strip()
    is_valid = verify_password(cleaned_otp, record.otp_hash) or (bool(demo_code) and cleaned_otp == demo_code)
    if not is_valid:
        record.attempts += 1
        db.commit()
        remaining = max(0, settings.OTP_MAX_ATTEMPTS - record.attempts)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid OTP. {remaining} attempts remaining.",
        )

    record.used = True
    db.commit()
    return norm_phone


@router.post("/otp/send")
def send_otp(payload: OtpSendRequest, db: Session = Depends(get_db)):
    return issue_and_send_otp(db, payload.phone, payload.purpose)


@router.post("/otp/verify", response_model=AuthResponse)
def verify_otp(
    payload: OtpVerifyRequest,
    optional_user: Optional[Profile] = Depends(_get_optional_current_user),
    db: Session = Depends(get_db),
):
    norm_phone = verify_phone_otp_record(db, payload.phone, payload.otp)
    return _complete_phone_auth(
        db=db,
        norm_phone=norm_phone,
        optional_user=optional_user,
        full_name=payload.full_name,
        district=payload.district,
        village=payload.village,
        preferred_language=payload.preferred_language,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )


@router.post("/firebase-phone", response_model=AuthResponse)
def firebase_phone_login(
    payload: FirebasePhoneAuthRequest,
    optional_user: Optional[Profile] = Depends(_get_optional_current_user),
    db: Session = Depends(get_db),
):
    """
    Verify a Firebase Phone Auth ID token via firebase-admin and issue a 30-day session JWT.
    Does NOT touch the local OtpVerification table.
    """
    try:
        claims = verify_firebase_phone_id_token(payload.id_token)
        norm_phone = normalize_phone(claims["phone_number"])
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_FIREBASE_TOKEN", "message": f"Invalid Firebase Phone Auth token: {exc}"},
        )

    return _complete_phone_auth(
        db=db,
        norm_phone=norm_phone,
        optional_user=optional_user,
        full_name=payload.full_name,
        district=payload.district,
        village=payload.village,
        preferred_language=payload.preferred_language,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )


def _complete_phone_auth(
    db: Session,
    norm_phone: str,
    optional_user: Optional[Profile],
    full_name: Optional[str],
    district: Optional[str],
    village: Optional[str],
    preferred_language: Optional[str],
    latitude: Optional[float],
    longitude: Optional[float],
) -> AuthResponse:
    existing_phone_user = db.query(Profile).filter(Profile.phone == norm_phone).first()

    # If the caller is currently a guest session, upgrade THAT SAME profile row in-place!
    if optional_user and getattr(optional_user, "is_guest", False):
        if existing_phone_user and existing_phone_user.id != optional_user.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This mobile number already has a registered account. Please sign in with OTP or PIN.",
            )
        optional_user.phone = norm_phone
        optional_user.is_guest = False
        if full_name and full_name.strip():
            optional_user.full_name = full_name.strip()
        if district and district.strip():
            optional_user.district = district.strip()
        if village is not None:
            optional_user.village = village.strip() or None
        if preferred_language:
            optional_user.preferred_language = preferred_language
        if latitude is not None:
            optional_user.latitude = latitude
        if longitude is not None:
            optional_user.longitude = longitude
        optional_user.pin_failed_attempts = 0
        optional_user.pin_locked_until = None
        db.commit()
        db.refresh(optional_user)
        token = create_access_token(optional_user.id, optional_user.email, optional_user.role)
        return AuthResponse(access_token=token, user=ProfileOut.model_validate(optional_user))

    user = existing_phone_user
    if not user:
        user = Profile(
            email=None,
            phone=norm_phone,
            password_hash=None,
            full_name=(full_name or "Farmer").strip(),
            role="farmer",
            is_guest=False,
            district=(district or "Coimbatore").strip(),
            village=village.strip() if village else None,
            preferred_language=preferred_language or "ta",
            latitude=latitude if latitude is not None else 11.0168,
            longitude=longitude if longitude is not None else 76.9558,
            is_active=True,
        )
        db.add(user)
    else:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been deactivated by an administrator.",
            )
        user.pin_failed_attempts = 0
        user.pin_locked_until = None

    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.post("/pin/set", response_model=ProfileOut)
def set_pin(
    payload: PinSetRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if getattr(current_user, "is_guest", False) or not current_user.phone:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please verify your mobile number with OTP before setting a 4-digit PIN.",
        )
    current_user.pin_hash = hash_password(payload.pin)
    current_user.pin_failed_attempts = 0
    current_user.pin_locked_until = None
    db.commit()
    db.refresh(current_user)
    return ProfileOut.model_validate(current_user)


@router.post("/pin/login", response_model=AuthResponse)
def login_with_pin(payload: PinLoginRequest, db: Session = Depends(get_db)):
    try:
        norm_phone = normalize_phone(payload.phone)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    user = db.query(Profile).filter(Profile.phone == norm_phone).first()
    if not user or user.is_guest:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found for this phone number. Sign in with OTP first.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by an administrator.",
        )
    if user.role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrators must sign in through the Administrator Login portal.",
        )
    if not user.pin_hash:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="4-digit PIN is not set yet. Please login with OTP first.",
        )
    if user.pin_locked_until and user.pin_locked_until > datetime.utcnow():
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="PIN locked after 5 wrong attempts. Please reset using Phone OTP.",
        )

    if not verify_password(payload.pin, user.pin_hash):
        user.pin_failed_attempts = (user.pin_failed_attempts or 0) + 1
        if user.pin_failed_attempts >= 5:
            user.pin_locked_until = datetime.utcnow() + timedelta(days=3650)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail="PIN locked after 5 wrong attempts. Please verify Phone OTP to unlock.",
            )
        db.commit()
        remaining = 5 - user.pin_failed_attempts
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Incorrect 4-digit PIN. {remaining} attempts left.",
        )

    user.pin_failed_attempts = 0
    user.pin_locked_until = None
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_farmer(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(Profile).filter(Profile.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists.",
        )

    # Strictly enforce role='farmer' on public registration (never allow self-registration as admin)
    user = Profile(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        role="farmer",
        district=payload.district.strip(),
        village=payload.village.strip() if payload.village else None,
        preferred_language=payload.preferred_language,
        latitude=payload.latitude if payload.latitude is not None else 11.0168,
        longitude=payload.longitude if payload.longitude is not None else 76.9558,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login_farmer(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(Profile).filter(Profile.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by an administrator.",
        )
    if user.role != "farmer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrators must sign in through the Administrator Login portal.",
        )

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.post("/admin/login", response_model=AuthResponse)
def login_admin(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(Profile).filter(Profile.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator credentials.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator account is inactive.",
        )
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Administrator privileges required.",
        )

    token = create_access_token(user.id, user.email, user.role)
    return AuthResponse(access_token=token, user=ProfileOut.model_validate(user))


@router.get("/me", response_model=ProfileOut)
def get_me(current_user: Profile = Depends(get_current_user)):
    return ProfileOut.model_validate(current_user)


@router.patch("/me", response_model=ProfileOut)
def update_me(
    payload: ProfileUpdateRequest,
    current_user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Role cannot be modified here; only safe profile fields are updated
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)
    return ProfileOut.model_validate(current_user)
