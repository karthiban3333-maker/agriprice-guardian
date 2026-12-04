from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
)
from app.database import get_db
from app.models.models import Profile
from app.schemas.schemas import (
    RegisterRequest,
    LoginRequest,
    AuthResponse,
    ProfileOut,
    ProfileUpdateRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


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
