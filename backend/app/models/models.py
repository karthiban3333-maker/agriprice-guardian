import uuid
from datetime import datetime, date
from sqlalchemy import (
    Column,
    String,
    Float,
    Boolean,
    DateTime,
    Date,
    Integer,
    ForeignKey,
    UniqueConstraint,
    Text,
)
from sqlalchemy.orm import relationship
from app.database import Base


def gen_uuid() -> str:
    return str(uuid.uuid4())


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    email = Column(String(255), unique=True, nullable=True, index=True)
    password_hash = Column(String(255), nullable=True)
    full_name = Column(String(150), nullable=False)
    phone = Column(String(30), unique=True, nullable=True, index=True)
    role = Column(String(20), nullable=False, default="farmer", index=True)
    district = Column(String(100), nullable=False, default="Coimbatore")
    village = Column(String(150), nullable=True)
    preferred_language = Column(String(10), nullable=False, default="ta")
    latitude = Column(Float, nullable=True, default=11.0168)
    longitude = Column(Float, nullable=True, default=76.9558)
    is_active = Column(Boolean, nullable=False, default=True)
    is_guest = Column(Boolean, nullable=False, default=False)
    pin_hash = Column(String(255), nullable=True)
    pin_failed_attempts = Column(Integer, nullable=False, default=0)
    pin_locked_until = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    @property
    def has_pin(self) -> bool:
        return bool(self.pin_hash)

    farmer_crops = relationship("FarmerCrop", back_populates="user", cascade="all, delete-orphan")
    price_alerts = relationship("PriceAlert", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    transport_costs = relationship("TransportCost", back_populates="user", cascade="all, delete-orphan")


class Crop(Base):
    __tablename__ = "crops"
    __table_args__ = (UniqueConstraint("name", "variety", name="uq_crop_name_variety"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(100), nullable=False, index=True)
    name_ta = Column(String(100), nullable=True)
    variety = Column(String(100), nullable=False, default="Local")
    unit = Column(String(30), nullable=False, default="Quintal")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    market_prices = relationship("MarketPrice", back_populates="crop", cascade="all, delete-orphan")
    farmer_crops = relationship("FarmerCrop", back_populates="crop", cascade="all, delete-orphan")
    shelf_life = relationship("CropShelfLife", back_populates="crop", uselist=False, cascade="all, delete-orphan")


class CropShelfLife(Base):
    __tablename__ = "crop_shelf_life"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), unique=True, nullable=False)
    shelf_life_days = Column(Integer, nullable=False, default=5)
    spoilage_rate_per_day = Column(Float, nullable=False, default=0.02)
    notes = Column(Text, nullable=False, default="Assumption – editable by admin")
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    crop = relationship("Crop", back_populates="shelf_life")


class Mandi(Base):
    __tablename__ = "mandis"
    __table_args__ = (UniqueConstraint("name", "district", "state", name="uq_mandi_location"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    name = Column(String(150), nullable=False, index=True)
    name_ta = Column(String(150), nullable=True)
    district = Column(String(100), nullable=False, index=True)
    state = Column(String(100), nullable=False, default="Tamil Nadu")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    market_type = Column(String(80), nullable=False, default="Regulated Mandi")
    contact_phone = Column(String(30), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    market_prices = relationship("MarketPrice", back_populates="mandi", cascade="all, delete-orphan")


class MarketPrice(Base):
    __tablename__ = "market_prices"
    __table_args__ = (
        UniqueConstraint("crop_id", "mandi_id", "variety", "price_date", "source", name="uq_market_price_record"),
    )

    id = Column(String(36), primary_key=True, default=gen_uuid)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    mandi_id = Column(String(36), ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False, index=True)
    variety = Column(String(100), nullable=False, default="Local")
    min_price = Column(Float, nullable=False)
    max_price = Column(Float, nullable=False)
    modal_price = Column(Float, nullable=False)
    arrival_quantity = Column(Float, nullable=True)
    price_date = Column(Date, nullable=False, index=True)
    source = Column(String(150), nullable=False, default="Synthetic Demo Data")
    source_record_id = Column(String(150), nullable=True)
    data_category = Column(String(30), nullable=False, default="demo")  # recent | historical | demo | official
    fetched_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    verification_status = Column(String(20), nullable=False, default="pending", index=True)
    audit_note = Column(Text, nullable=True)

    crop = relationship("Crop", back_populates="market_prices")
    mandi = relationship("Mandi", back_populates="market_prices")


class FarmerCrop(Base):
    __tablename__ = "farmer_crops"
    __table_args__ = (UniqueConstraint("user_id", "crop_id", name="uq_farmer_crop"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False)
    expected_quantity = Column(Float, nullable=False, default=10.0)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("Profile", back_populates="farmer_crops")
    crop = relationship("Crop", back_populates="farmer_crops")


class PriceAlert(Base):
    __tablename__ = "price_alerts"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False)
    mandi_id = Column(String(36), ForeignKey("mandis.id", ondelete="CASCADE"), nullable=True)
    target_price = Column(Float, nullable=False)
    condition = Column(String(40), nullable=False, default="rises_above")
    percentage_threshold = Column(Float, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("Profile", back_populates="price_alerts")
    crop = relationship("Crop")
    mandi = relationship("Mandi")


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        UniqueConstraint("user_id", "alert_id", "market_price_id", name="uq_notification_dedup"),
    )

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    alert_id = Column(String(36), ForeignKey("price_alerts.id", ondelete="SET NULL"), nullable=True)
    market_price_id = Column(String(36), ForeignKey("market_prices.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    crop_name = Column(String(100), nullable=True)
    mandi_name = Column(String(150), nullable=True)
    triggered_price = Column(Float, nullable=True)
    status = Column(String(20), nullable=False, default="unread", index=True)
    sent_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("Profile", back_populates="notifications")


class TransportCost(Base):
    __tablename__ = "transport_costs"
    __table_args__ = (UniqueConstraint("user_id", "mandi_id", name="uq_user_mandi_transport"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    mandi_id = Column(String(36), ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False)
    transport_cost_per_quintal = Column(Float, nullable=False, default=0.0)
    other_cost_per_quintal = Column(Float, nullable=False, default=0.0)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("Profile", back_populates="transport_costs")
    mandi = relationship("Mandi")


class Prediction(Base):
    __tablename__ = "predictions"
    __table_args__ = (
        UniqueConstraint("crop_id", "mandi_id", "prediction_date", "target_date", "model_name", name="uq_prediction_entry"),
    )

    id = Column(String(36), primary_key=True, default=gen_uuid)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    mandi_id = Column(String(36), ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False, index=True)
    prediction_date = Column(Date, nullable=False)
    target_date = Column(Date, nullable=False)
    predicted_price = Column(Float, nullable=False)
    lower_price = Column(Float, nullable=True)
    upper_price = Column(Float, nullable=True)
    model_name = Column(String(100), nullable=False)
    mae_score = Column(Float, nullable=True)
    trend = Column(String(30), nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    crop = relationship("Crop")
    mandi = relationship("Mandi")


class DataImport(Base):
    __tablename__ = "data_imports"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    source = Column(String(150), nullable=False)
    file_name = Column(String(255), nullable=False)
    total_rows = Column(Integer, nullable=False, default=0)
    records_imported = Column(Integer, nullable=False, default=0)
    records_rejected = Column(Integer, nullable=False, default=0)
    duplicate_records = Column(Integer, nullable=False, default=0)
    verification_required = Column(Integer, nullable=False, default=0)
    status = Column(String(30), nullable=False, default="completed")
    imported_by = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True)
    imported_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class WeatherCache(Base):
    __tablename__ = "weather_cache"

    mandi_id = Column(String(36), ForeignKey("mandis.id", ondelete="CASCADE"), primary_key=True)
    payload_json = Column(Text, nullable=False)
    fetched_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class ReferencePrice(Base):
    __tablename__ = "reference_prices"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    reference_type = Column(String(100), nullable=False, default="MSP / Reference")
    price_inr_per_quintal = Column(Float, nullable=False)
    source_name = Column(String(200), nullable=False)
    source_url = Column(String(500), nullable=True)
    effective_from = Column(Date, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    crop = relationship("Crop")


class SharedTransportPool(Base):
    __tablename__ = "shared_transport_pools"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    creator_user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    district = Column(String(100), nullable=False, index=True)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False)
    mandi_id = Column(String(36), ForeignKey("mandis.id", ondelete="CASCADE"), nullable=False)
    target_date = Column(Date, nullable=False)
    estimated_total_truck_cost = Column(Float, nullable=False)
    notes = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="open")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    crop = relationship("Crop")
    mandi = relationship("Mandi")
    participants = relationship("SharedTransportParticipant", back_populates="pool", cascade="all, delete-orphan")


class SharedTransportParticipant(Base):
    __tablename__ = "shared_transport_participants"
    __table_args__ = (UniqueConstraint("pool_id", "user_id", name="uq_pool_user"),)

    id = Column(String(36), primary_key=True, default=gen_uuid)
    pool_id = Column(String(36), ForeignKey("shared_transport_pools.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)
    quantity_quintals = Column(Float, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    pool = relationship("SharedTransportPool", back_populates="participants")
    user = relationship("Profile")


# ============================================================================
# PHONE OTP & TWO-WAY MANDI DEALER MARKETPLACE MODELS
# ============================================================================
class OtpVerification(Base):
    __tablename__ = "otp_verifications"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    phone = Column(String(30), nullable=False, index=True)
    otp_hash = Column(String(255), nullable=False)
    purpose = Column(String(30), nullable=False, default="login")
    attempts = Column(Integer, nullable=False, default=0)
    used = Column(Boolean, nullable=False, default=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class DealerProfile(Base):
    __tablename__ = "dealer_profiles"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    mandi_id = Column(String(36), ForeignKey("mandis.id", ondelete="RESTRICT"), nullable=False, index=True)
    business_name = Column(String(180), nullable=False)
    licence_no = Column(String(100), nullable=True)
    status = Column(String(20), nullable=False, default="pending", index=True)  # pending | approved | rejected
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("Profile")
    mandi = relationship("Mandi")
    buy_bids = relationship("BuyBid", back_populates="dealer", cascade="all, delete-orphan")


class BuyBid(Base):
    __tablename__ = "buy_bids"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    dealer_id = Column(String(36), ForeignKey("dealer_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    price_per_quintal = Column(Float, nullable=False)
    price_a = Column(Float, nullable=True)
    price_b = Column(Float, nullable=True)
    price_c = Column(Float, nullable=True)
    min_qty_kg = Column(Float, nullable=False, default=50.0)
    max_qty_kg = Column(Float, nullable=False, default=10000.0)
    grade = Column(String(10), nullable=False, default="ANY")  # A | B | C | ANY
    valid_until = Column(DateTime, nullable=False)
    is_active = Column(Boolean, nullable=False, default=True, index=True)
    is_demo = Column(Boolean, nullable=False, default=False)
    is_flagged = Column(Boolean, nullable=False, default=False, index=True)
    flag_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    dealer = relationship("DealerProfile", back_populates="buy_bids")
    crop = relationship("Crop")


class FarmerStock(Base):
    __tablename__ = "farmer_stocks"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    crop_id = Column(String(36), ForeignKey("crops.id", ondelete="CASCADE"), nullable=False, index=True)
    quantity_kg = Column(Float, nullable=False)
    grade = Column(String(10), nullable=False, default="B")  # A | B | C
    photo_path = Column(String(500), nullable=True)
    photo_required = Column(Boolean, nullable=False, default=False)
    expected_price_per_quintal = Column(Float, nullable=True)
    ready_date = Column(Date, nullable=False)
    status = Column(String(20), nullable=False, default="available", index=True)  # available | matched | sold | withdrawn
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    user = relationship("Profile")
    crop = relationship("Crop")


class Interest(Base):
    __tablename__ = "interests"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    farmer_stock_id = Column(String(36), ForeignKey("farmer_stocks.id", ondelete="CASCADE"), nullable=False, index=True)
    bid_id = Column(String(36), ForeignKey("buy_bids.id", ondelete="SET NULL"), nullable=True, index=True)
    dealer_id = Column(String(36), ForeignKey("dealer_profiles.id", ondelete="CASCADE"), nullable=True, index=True)
    initiator = Column(String(20), nullable=False)  # farmer | dealer
    status = Column(String(20), nullable=False, default="pending", index=True)  # pending | accepted | declined | expired
    quality_status = Column(String(30), nullable=False, default="pending")  # pending | confirmed | downgraded | farmer_accepted | farmer_rejected
    final_grade = Column(String(10), nullable=True)
    final_price = Column(Float, nullable=True)
    downgrade_reason = Column(String(30), nullable=True)  # size | soft | spots | mixed
    token_no = Column(Integer, nullable=True)
    slot_date = Column(Date, nullable=True)
    slot_label = Column(String(50), nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    farmer_stock = relationship("FarmerStock")
    bid = relationship("BuyBid")
    dealer = relationship("DealerProfile")
