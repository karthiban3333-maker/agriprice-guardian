from datetime import date, datetime
from typing import List, Optional, Literal
from pydantic import BaseModel, EmailStr, Field


# ============================================================================
# AUTH & PROFILE SCHEMAS
# ============================================================================
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: Optional[str] = Field(None, max_length=30)
    district: str = Field("Coimbatore", max_length=100)
    village: Optional[str] = Field(None, max_length=150)
    preferred_language: Literal["en", "ta"] = "en"
    latitude: Optional[float] = 11.0168
    longitude: Optional[float] = 76.9558


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class ProfileOut(BaseModel):
    id: str
    email: Optional[str] = None
    full_name: str
    phone: Optional[str] = None
    role: str
    district: str
    village: Optional[str] = None
    preferred_language: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_active: bool
    is_guest: bool = False
    has_pin: bool = False
    created_at: datetime

    class Config:
        from_attributes = True


class GuestAuthRequest(BaseModel):
    full_name: Optional[str] = Field("Guest Farmer", max_length=150)
    district: str = Field("Coimbatore", max_length=100)
    village: Optional[str] = Field(None, max_length=150)
    preferred_language: Literal["en", "ta"] = "ta"
    latitude: Optional[float] = 11.0168
    longitude: Optional[float] = 76.9558


class OtpSendRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=30)
    purpose: Literal["login", "register", "upgrade_guest", "dealer_register", "pin_reset"] = "login"


class OtpVerifyRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=30)
    otp: str = Field(..., min_length=4, max_length=8)
    full_name: Optional[str] = Field(None, max_length=150)
    district: Optional[str] = Field(None, max_length=100)
    village: Optional[str] = Field(None, max_length=150)
    preferred_language: Optional[Literal["en", "ta"]] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class FirebasePhoneAuthRequest(BaseModel):
    id_token: str = Field(..., min_length=10)
    full_name: Optional[str] = Field(None, max_length=150)
    district: Optional[str] = Field(None, max_length=100)
    village: Optional[str] = Field(None, max_length=150)
    preferred_language: Optional[Literal["en", "ta"]] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class PinSetRequest(BaseModel):
    pin: str = Field(..., pattern=r"^\d{4}$")


class PinLoginRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=30)
    pin: str = Field(..., pattern=r"^\d{4}$")


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    phone: Optional[str] = Field(None, max_length=30)
    district: Optional[str] = Field(None, max_length=100)
    village: Optional[str] = Field(None, max_length=150)
    preferred_language: Optional[Literal["en", "ta"]] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: ProfileOut


# ============================================================================
# CROP SCHEMAS
# ============================================================================
class CropCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    name_ta: Optional[str] = Field(None, max_length=100)
    variety: str = Field("Local", max_length=100)
    unit: str = Field("Quintal", max_length=30)
    is_active: bool = True


class CropUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    name_ta: Optional[str] = None
    variety: Optional[str] = None
    unit: Optional[str] = None
    is_active: Optional[bool] = None


class CropShelfLifeOut(BaseModel):
    id: str
    crop_id: str
    shelf_life_days: int
    spoilage_rate_per_day: float
    notes: str
    updated_at: datetime

    class Config:
        from_attributes = True


class CropShelfLifeUpdate(BaseModel):
    shelf_life_days: int = Field(..., ge=1, le=30)
    spoilage_rate_per_day: float = Field(..., ge=0.0, le=0.5)
    notes: Optional[str] = Field(None, max_length=500)


class CropOut(BaseModel):
    id: str
    name: str
    name_ta: Optional[str]
    variety: str
    unit: str
    is_active: bool
    created_at: datetime
    shelf_life: Optional[CropShelfLifeOut] = None

    class Config:
        from_attributes = True


class FarmerCropCreate(BaseModel):
    crop_id: str
    expected_quantity: float = Field(10.0, ge=0.0, le=100000.0)


class FarmerCropOut(BaseModel):
    id: str
    user_id: str
    crop_id: str
    expected_quantity: float
    created_at: datetime
    crop: CropOut

    class Config:
        from_attributes = True


# ============================================================================
# MANDI SCHEMAS
# ============================================================================
class MandiCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    name_ta: Optional[str] = Field(None, max_length=150)
    district: str = Field(..., min_length=2, max_length=100)
    state: str = Field("Tamil Nadu", max_length=100)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    market_type: str = Field("Regulated Mandi", max_length=80)
    contact_phone: Optional[str] = Field(None, max_length=30)
    is_active: bool = True


class MandiUpdate(BaseModel):
    name: Optional[str] = None
    name_ta: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    market_type: Optional[str] = None
    contact_phone: Optional[str] = Field(None, max_length=30)
    is_active: Optional[bool] = None


class MandiOut(BaseModel):
    id: str
    name: str
    name_ta: Optional[str]
    district: str
    state: str
    latitude: float
    longitude: float
    market_type: str
    contact_phone: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ============================================================================
# MARKET PRICE SCHEMAS
# ============================================================================
class MarketPriceOut(BaseModel):
    id: str
    crop_id: str
    mandi_id: str
    crop_name: str
    crop_name_ta: Optional[str] = None
    mandi_name: str
    mandi_name_ta: Optional[str] = None
    district: str
    state: str
    variety: str
    min_price: float
    max_price: float
    modal_price: float
    arrival_quantity: Optional[float]
    price_date: date
    source: str
    source_record_id: Optional[str]
    data_category: str
    fetched_at: datetime
    verification_status: str
    audit_note: Optional[str] = None


class ManualPriceCreate(BaseModel):
    crop_id: str
    mandi_id: str
    variety: str = "Local"
    min_price: float = Field(..., ge=0)
    max_price: float = Field(..., ge=0)
    modal_price: float = Field(..., ge=0)
    arrival_quantity: Optional[float] = Field(None, ge=0)
    price_date: date
    source: str = "Admin Manual Entry (Demo)"
    data_category: Literal["recent", "historical", "demo", "official"] = "demo"
    verification_status: Literal["pending", "verified", "rejected"] = "verified"


class PriceVerifyRequest(BaseModel):
    verification_status: Literal["verified", "rejected", "pending"]
    min_price: Optional[float] = Field(None, ge=0)
    max_price: Optional[float] = Field(None, ge=0)
    modal_price: Optional[float] = Field(None, ge=0)
    audit_note: Optional[str] = Field(None, max_length=500)


# ============================================================================
# PROFIT CALCULATION SCHEMAS
# ============================================================================
class ProfitCompareItem(BaseModel):
    mandi_id: str
    transport_cost_per_quintal: float = Field(0.0, ge=0)
    other_cost_per_quintal: float = Field(0.0, ge=0)


class ProfitCalculateRequest(BaseModel):
    crop_id: str
    quantity_quintals: float = Field(..., gt=0, le=100000)
    mandi_id: Optional[str] = None
    modal_price_override: Optional[float] = Field(None, ge=0)
    transport_cost_per_quintal: float = Field(0.0, ge=0)
    other_cost_per_quintal: float = Field(0.0, ge=0)
    farmer_lat: Optional[float] = None
    farmer_lng: Optional[float] = None
    compare_mandis: Optional[List[ProfitCompareItem]] = None


# ============================================================================
# ALERTS & NOTIFICATIONS SCHEMAS
# ============================================================================
class AlertCreate(BaseModel):
    crop_id: str
    mandi_id: Optional[str] = None
    target_price: float = Field(..., ge=0)
    condition: Literal[
        "target_reached",
        "rises_above",
        "drops_below",
        "rises_by_percent",
        "better_net_return",
    ] = "rises_above"
    percentage_threshold: Optional[float] = Field(None, ge=0, le=500)
    is_active: bool = True


class AlertUpdate(BaseModel):
    target_price: Optional[float] = Field(None, ge=0)
    condition: Optional[
        Literal[
            "target_reached",
            "rises_above",
            "drops_below",
            "rises_by_percent",
            "better_net_return",
        ]
    ] = None
    percentage_threshold: Optional[float] = Field(None, ge=0, le=500)
    is_active: Optional[bool] = None


class AlertOut(BaseModel):
    id: str
    user_id: str
    crop_id: str
    crop_name: str
    mandi_id: Optional[str]
    mandi_name: Optional[str]
    target_price: float
    condition: str
    percentage_threshold: Optional[float]
    is_active: bool
    created_at: datetime


class NotificationOut(BaseModel):
    id: str
    user_id: str
    alert_id: Optional[str]
    market_price_id: Optional[str]
    title: str
    message: str
    crop_name: Optional[str]
    mandi_name: Optional[str]
    triggered_price: Optional[float]
    status: str
    sent_at: datetime
    created_at: datetime

    class Config:
        from_attributes = True


# ============================================================================
# PREDICTIONS & ANOMALY SCHEMAS
# ============================================================================
class PredictionRequest(BaseModel):
    crop_id: str
    mandi_id: str
    horizon_days: Literal[3, 7] = 3


class AnomalyAnalyzeRequest(BaseModel):
    crop_id: Optional[str] = None
    mandi_id: Optional[str] = None


# ============================================================================
# SELL-OR-HOLD ADVISOR SCHEMAS
# ============================================================================
class AdvisorRequest(BaseModel):
    crop_id: str
    variety: Optional[str] = None
    quantity_quintals: float = Field(..., gt=0, le=100000)
    origin_lat: Optional[float] = Field(None, ge=-90, le=90)
    origin_lng: Optional[float] = Field(None, ge=-180, le=180)
    storage_cost_per_quintal_per_day: float = Field(0.0, ge=0, le=5000)
    max_distance_km: float = Field(150.0, ge=1.0, le=1000.0)
    min_uplift_pct: float = Field(0.03, ge=0.0, le=0.5)
    min_uplift_per_quintal: float = Field(1.0, ge=0.0, le=1000.0)


# ============================================================================
# REFERENCE PRICE (FAIR PRICE METER) SCHEMAS
# ============================================================================
class ReferencePriceCreate(BaseModel):
    crop_id: str
    reference_type: str = Field("MSP / Official Reference", min_length=2, max_length=100)
    price_inr_per_quintal: float = Field(..., gt=0)
    source_name: str = Field(..., min_length=2, max_length=200)
    source_url: Optional[str] = Field(None, max_length=500)
    effective_from: date


class ReferencePriceOut(BaseModel):
    id: str
    crop_id: str
    crop_name: Optional[str] = None
    reference_type: str
    price_inr_per_quintal: float
    source_name: str
    source_url: Optional[str]
    effective_from: date
    created_at: datetime


# ============================================================================
# SHARED TRANSPORT (GROUP SELL) SCHEMAS
# ============================================================================
class GroupSellCreate(BaseModel):
    crop_id: str
    mandi_id: str
    target_date: date
    quantity_quintals: float = Field(..., gt=0, le=5000)
    estimated_total_truck_cost: float = Field(..., gt=0, le=500000)
    notes: Optional[str] = Field(None, max_length=300)


class GroupSellJoin(BaseModel):
    quantity_quintals: float = Field(..., gt=0, le=5000)


# ============================================================================
# MANDI DEALER MARKETPLACE & FARMER STOCK MATCHING SCHEMAS
# ============================================================================
class DealerRegisterRequest(BaseModel):
    phone: str = Field(..., min_length=10, max_length=30)
    otp: str = Field(..., min_length=4, max_length=8)
    full_name: str = Field(..., min_length=2, max_length=150)
    business_name: str = Field(..., min_length=2, max_length=180)
    mandi_id: str
    licence_no: Optional[str] = Field(None, max_length=100)
    district: Optional[str] = Field(None, max_length=100)
    preferred_language: Literal["en", "ta"] = "ta"
    pin: Optional[str] = Field(None, pattern=r"^\d{4}$")


class DealerProfileOut(BaseModel):
    id: str
    user_id: str
    mandi_id: str
    mandi_name: Optional[str] = None
    mandi_district: Optional[str] = None
    business_name: str
    licence_no: Optional[str] = None
    status: str
    is_demo: bool = False
    owner_name: Optional[str] = None
    owner_phone: Optional[str] = None
    created_at: datetime


class DealerStatusUpdateRequest(BaseModel):
    status: Literal["pending", "approved", "rejected", "suspended"]


class BuyBidCreate(BaseModel):
    crop_id: str
    price_per_quintal: float = Field(..., gt=0)
    price_a: Optional[float] = Field(None, gt=0)
    price_b: Optional[float] = Field(None, gt=0)
    price_c: Optional[float] = Field(None, gt=0)
    min_qty_kg: float = Field(50.0, gt=0)
    max_qty_kg: float = Field(10000.0, gt=0)
    grade: Literal["A", "B", "C", "ANY"] = "ANY"
    valid_until: Optional[datetime] = None


class BuyBidUpdate(BaseModel):
    price_per_quintal: Optional[float] = Field(None, gt=0)
    price_a: Optional[float] = Field(None, gt=0)
    price_b: Optional[float] = Field(None, gt=0)
    price_c: Optional[float] = Field(None, gt=0)
    min_qty_kg: Optional[float] = Field(None, gt=0)
    max_qty_kg: Optional[float] = Field(None, gt=0)
    grade: Optional[Literal["A", "B", "C", "ANY"]] = None
    valid_until: Optional[datetime] = None
    is_active: Optional[bool] = None


class BidFlagRequest(BaseModel):
    is_flagged: bool = True
    flag_reason: Optional[str] = Field(None, max_length=300)


class BuyBidOut(BaseModel):
    id: str
    dealer_id: str
    crop_id: str
    crop_name: Optional[str] = None
    crop_name_ta: Optional[str] = None
    variety: Optional[str] = None
    price_per_quintal: float
    price_per_kg: float
    price_a: Optional[float] = None
    price_b: Optional[float] = None
    price_c: Optional[float] = None
    min_qty_kg: float
    max_qty_kg: float
    grade: str = "ANY"
    valid_until: datetime
    is_active: bool
    is_demo: bool = False
    is_flagged: bool = False
    flag_reason: Optional[str] = None
    created_at: datetime


class FarmerStockCreate(BaseModel):
    crop_id: str
    quantity_kg: float = Field(..., gt=0, le=500000)
    grade: Literal["A", "B", "C"] = "B"
    photo_required: bool = False
    expected_price_per_quintal: Optional[float] = Field(None, gt=0)
    ready_date: Optional[date] = None


class FarmerStockUpdate(BaseModel):
    quantity_kg: Optional[float] = Field(None, gt=0, le=500000)
    grade: Optional[Literal["A", "B", "C"]] = None
    expected_price_per_quintal: Optional[float] = Field(None, gt=0)
    ready_date: Optional[date] = None
    status: Optional[Literal["available", "matched", "sold", "withdrawn"]] = None


class FarmerStockOut(BaseModel):
    id: str
    user_id: str
    crop_id: str
    crop_name: str
    crop_name_ta: Optional[str] = None
    variety: str
    quantity_kg: float
    quantity_quintals: float
    grade: str = "B"
    photo_url: Optional[str] = None
    has_photo: bool = False
    photo_required: bool = False
    expected_price_per_quintal: Optional[float] = None
    ready_date: date
    status: str
    created_at: datetime


class InterestCreate(BaseModel):
    farmer_stock_id: str
    bid_id: Optional[str] = None
    note: Optional[str] = Field(None, max_length=300)


class InterestStatusUpdate(BaseModel):
    status: Literal["accepted", "declined"]


class DealerQualityCheckRequest(BaseModel):
    action: Literal["confirm", "downgrade"]
    final_grade: Optional[Literal["A", "B", "C"]] = None
    downgrade_reason: Optional[Literal["size", "soft", "spots", "mixed"]] = None
    final_price: Optional[float] = Field(None, gt=0)


class FarmerDowngradeResponseRequest(BaseModel):
    decision: Literal["accept", "reject"]


class InterestOut(BaseModel):
    id: str
    farmer_stock_id: str
    bid_id: Optional[str] = None
    dealer_id: Optional[str] = None
    initiator: str
    status: str
    quality_status: str = "pending"
    final_grade: Optional[str] = None
    final_price: Optional[float] = None
    final_price_per_kg: Optional[float] = None
    downgrade_reason: Optional[str] = None
    farmer_grade: Optional[str] = None
    farmer_grade_accuracy_label: Optional[str] = None
    has_photo: bool = False
    photo_url: Optional[str] = None
    crop_id: Optional[str] = None
    note: Optional[str] = None
    crop_name: str
    crop_name_ta: Optional[str] = None
    quantity_kg: float
    price_per_quintal: Optional[float] = None
    mandi_name: Optional[str] = None
    dealer_business_name: Optional[str] = None
    farmer_display_name: Optional[str] = None
    farmer_district: Optional[str] = None
    farmer_village: Optional[str] = None
    counterparty_phone: Optional[str] = None
    token_no: Optional[int] = None
    slot_date: Optional[date] = None
    slot_label: Optional[str] = None
    pickup_place: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class CustomCropCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    name_ta: Optional[str] = Field(None, max_length=100)
    variety: str = Field("Local", max_length=100)
