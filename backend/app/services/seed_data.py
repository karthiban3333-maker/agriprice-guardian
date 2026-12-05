from datetime import date, datetime, timedelta
import math
import random
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models.models import (
    Profile,
    Crop,
    CropShelfLife,
    Mandi,
    MarketPrice,
    FarmerCrop,
    PriceAlert,
    Notification,
    TransportCost,
    DataImport,
    SharedTransportPool,
    SharedTransportParticipant,
    DealerProfile,
    BuyBid,
    FarmerStock,
)
from app.services.alert_engine import evaluate_alerts_for_price
from app.services.matching import default_eod_valid_until


def seed_database(db: Session) -> None:
    """
    Idempotently initializes admin account, sample farmer accounts,
    Coimbatore/Tamil Nadu pilot crops & mandis, 45-day synthetic demo history,
    sample alerts, and initial notifications.
    """
    # 1. Preconfigured Administrator
    admin = db.query(Profile).filter(Profile.email == settings.DEFAULT_ADMIN_EMAIL).first()
    if not admin:
        admin = Profile(
            email=settings.DEFAULT_ADMIN_EMAIL,
            password_hash=hash_password(settings.DEFAULT_ADMIN_PASSWORD),
            full_name=settings.DEFAULT_ADMIN_NAME,
            phone="+91-98422-00001",
            role="admin",
            district="Coimbatore",
            village="RS Puram",
            preferred_language="en",
            latitude=11.0045,
            longitude=76.9512,
            is_active=True,
        )
        db.add(admin)
        db.flush()

    # 2. Sample Farmers
    farmer1 = db.query(Profile).filter(Profile.email == "farmer@agriprice.in").first()
    if not farmer1:
        farmer1 = Profile(
            email="farmer@agriprice.in",
            password_hash=hash_password("Farmer@2026!"),
            full_name="Karthik Subramanian",
            phone="+919876543210",
            role="farmer",
            district="Coimbatore",
            village="Pollachi",
            preferred_language="en",
            latitude=10.6750,
            longitude=77.0150,
            is_active=True,
            is_guest=False,
            pin_hash=hash_password("1234"),
        )
        db.add(farmer1)
        db.flush()

    farmer2 = db.query(Profile).filter(Profile.email == "lakshmi@agriprice.in").first()
    if not farmer2:
        farmer2 = Profile(
            email="lakshmi@agriprice.in",
            password_hash=hash_password("Farmer@2026!"),
            full_name="Lakshmi Narayanan",
            phone="+919443111223",
            role="farmer",
            district="Coimbatore",
            village="Mettupalayam",
            preferred_language="ta",
            latitude=11.2900,
            longitude=76.9400,
            is_active=True,
        )
        db.add(farmer2)
        db.flush()

    # 3. Pilot Crops
    if db.query(Crop).count() == 0:
        crops_seed = [
            Crop(name="Tomato", name_ta="தக்காளி", variety="Hybrid", unit="Quintal", is_active=True),
            Crop(name="Onion", name_ta="வெங்காயம்", variety="Small (Shallot)", unit="Quintal", is_active=True),
            Crop(name="Banana", name_ta="வாழை", variety="Poovan", unit="Quintal", is_active=True),
            Crop(name="Paddy", name_ta="நெல்", variety="ADT-43", unit="Quintal", is_active=True),
        ]
        db.add_all(crops_seed)
        db.flush()

    crops = {c.name: c for c in db.query(Crop).all()}

    # 3B. Seed Crop Shelf Life Assumptions (explicitly editable by admin)
    shelf_life_defaults = {
        "Tomato": (4, 0.045, "Assumption – editable by admin: ambient post-harvest handling ~4.5%/day spoilage."),
        "Onion": (7, 0.008, "Assumption – editable by admin: cured dry storage ~0.8%/day spoilage."),
        "Banana": (5, 0.030, "Assumption – editable by admin: green-to-ripe transit ~3.0%/day spoilage."),
        "Paddy": (7, 0.002, "Assumption – editable by admin: dry grain storage ~0.2%/day loss."),
    }
    for cname, crop_obj in crops.items():
        existing_sl = db.query(CropShelfLife).filter(CropShelfLife.crop_id == crop_obj.id).first()
        if not existing_sl:
            days, rate, note = shelf_life_defaults.get(
                cname, (5, 0.02, "Assumption – editable by admin")
            )
            db.add(
                CropShelfLife(
                    crop_id=crop_obj.id,
                    shelf_life_days=days,
                    spoilage_rate_per_day=rate,
                    notes=note,
                )
            )
    db.flush()

    # 4. Verified Coimbatore & Surrounding Tamil Nadu Mandis
    if db.query(Mandi).count() == 0:
        mandis_seed = [
            Mandi(
                name="Pollachi Regulated Market",
                name_ta="பொள்ளாச்சி ஒழுங்குமுறை விற்பனைக்கூடம்",
                district="Coimbatore",
                state="Tamil Nadu",
                latitude=10.6589,
                longitude=77.0082,
                market_type="Regulated Mandi",
            ),
            Mandi(
                name="Coimbatore MGR Wholesale Market",
                name_ta="கோயம்புத்தூர் எம்.ஜி.ஆர் மொத்த சந்தை",
                district="Coimbatore",
                state="Tamil Nadu",
                latitude=11.0124,
                longitude=76.9585,
                market_type="Wholesale Market",
            ),
            Mandi(
                name="Mettupalayam Vegetable Market",
                name_ta="மேட்டுப்பாளையம் காய்கறி சந்தை",
                district="Coimbatore",
                state="Tamil Nadu",
                latitude=11.2997,
                longitude=76.9350,
                market_type="Wholesale Market",
            ),
            Mandi(
                name="Kinathukadavu Regulated Market",
                name_ta="கிணத்துக்கடவு ஒழுங்குமுறை விற்பனைக்கூடம்",
                district="Coimbatore",
                state="Tamil Nadu",
                latitude=10.8226,
                longitude=77.0185,
                market_type="Regulated Mandi",
            ),
            Mandi(
                name="Udumalpet Regulated Market",
                name_ta="உடுமலைப்பேட்டை ஒழுங்குமுறை விற்பனைக்கூடம்",
                district="Tiruppur",
                state="Tamil Nadu",
                latitude=10.5881,
                longitude=77.2478,
                market_type="Regulated Mandi",
            ),
            Mandi(
                name="Tiruppur Regulated Market",
                name_ta="திருப்பூர் ஒழுங்குமுறை விற்பனைக்கூடம்",
                district="Tiruppur",
                state="Tamil Nadu",
                latitude=11.1085,
                longitude=77.3411,
                market_type="Regulated Mandi",
            ),
            Mandi(
                name="Erode Regulated Market",
                name_ta="ஈரோடு ஒழுங்குமுறை விற்பனைக்கூடம்",
                district="Erode",
                state="Tamil Nadu",
                latitude=11.3410,
                longitude=77.7172,
                market_type="Regulated Mandi",
            ),
            Mandi(
                name="Oddanchatram Vegetable Market",
                name_ta="ஒட்டன்சத்திரம் காய்கறி சந்தை",
                district="Dindigul",
                state="Tamil Nadu",
                latitude=10.4836,
                longitude=77.7524,
                market_type="Regional Hub",
            ),
        ]
        db.add_all(mandis_seed)
        db.flush()

    mandis = db.query(Mandi).all()
    mandi_by_name = {m.name: m for m in mandis}

    # 5. Realistic 45-Day Historical + Recent Synthetic Demo Market Prices
    if db.query(MarketPrice).count() == 0:
        rng = random.Random(42)
        today = date.today()
        base_prices = {
            "Tomato": 2400.0,
            "Onion": 3400.0,
            "Banana": 2800.0,
            "Paddy": 2250.0,
        }
        base_arrivals = {
            "Tomato": 180.0,
            "Onion": 240.0,
            "Banana": 150.0,
            "Paddy": 420.0,
        }
        mandi_premium = {
            "Coimbatore MGR Wholesale Market": 1.07,
            "Oddanchatram Vegetable Market": 1.09,
            "Tiruppur Regulated Market": 1.04,
            "Erode Regulated Market": 1.05,
            "Pollachi Regulated Market": 1.00,
            "Mettupalayam Vegetable Market": 0.98,
            "Kinathukadavu Regulated Market": 0.96,
            "Udumalpet Regulated Market": 1.01,
        }

        price_rows = []
        days_back = 45
        for day_offset in range(days_back, -1, -1):
            p_date = today - timedelta(days=day_offset)
            # Mark last 3 days as 'recent' (still labeled Synthetic Demo Data in source), older as 'historical'
            category = "demo"
            for crop_name, crop_obj in crops.items():
                b_price = base_prices[crop_name]
                b_arr = base_arrivals[crop_name]
                # Smooth realistic cycle + trend
                wave = math.sin((days_back - day_offset) / 6.0) * (b_price * 0.08)
                trend = (days_back - day_offset) * (3.5 if crop_name in ("Onion", "Banana") else 1.5)

                for m in mandis:
                    prem = mandi_premium.get(m.name, 1.0)
                    noise = rng.uniform(-0.035, 0.035) * b_price
                    modal = round((b_price + wave + trend) * prem + noise, 2)
                    arrival = round(b_arr * prem * rng.uniform(0.85, 1.15), 1)

                    # Inject an oversupply glut condition in the last 3 days for Tomato at Mettupalayam
                    if (
                        crop_name == "Tomato"
                        and m.name == "Mettupalayam Vegetable Market"
                        and day_offset <= 2
                    ):
                        arrival = round(b_arr * 2.45 + rng.uniform(10, 35), 1)
                        modal = round(b_price * 0.68 + rng.uniform(-30, 20), 2)

                    # Inject an oversupply warning for Onion at Oddanchatram in last 2 days
                    if (
                        crop_name == "Onion"
                        and m.name == "Oddanchatram Vegetable Market"
                        and day_offset <= 1
                    ):
                        arrival = round(b_arr * 2.20, 1)
                        modal = round(b_price * 0.74, 2)

                    min_p = round(modal * 0.88, 2)
                    max_p = round(modal * 1.11, 2)

                    # Keep a few latest Kinathukadavu rows as 'pending' so Admin Data Verification has items to review!
                    ver_status = "verified"
                    if day_offset == 0 and m.name == "Kinathukadavu Regulated Market" and crop_name in ("Tomato", "Onion"):
                        ver_status = "pending"

                    price_rows.append(
                        MarketPrice(
                            crop_id=crop_obj.id,
                            mandi_id=m.id,
                            variety=crop_obj.variety,
                            min_price=min_p,
                            max_price=max_p,
                            modal_price=modal,
                            arrival_quantity=arrival,
                            price_date=p_date,
                            source="Synthetic Demo Data (Coimbatore Pilot)",
                            source_record_id=f"DEMO-{crop_name[:3].upper()}-{m.district[:3].upper()}-{p_date.isoformat()}",
                            data_category=category,
                            fetched_at=datetime.utcnow(),
                            verification_status=ver_status,
                        )
                    )

        db.add_all(price_rows)
        db.flush()

        # Log initial demo dataset import
        db.add(
            DataImport(
                source="Synthetic Demo Data (Coimbatore Pilot)",
                file_name="coimbatore_pilot_45d_seed.csv",
                total_rows=len(price_rows),
                records_imported=len(price_rows),
                records_rejected=0,
                duplicate_records=0,
                verification_required=2,
                status="completed",
                imported_by=admin.id,
            )
        )

    # 6. Farmer Selected Crops & Transport Costs
    if db.query(FarmerCrop).filter(FarmerCrop.user_id == farmer1.id).count() == 0:
        db.add_all([
            FarmerCrop(user_id=farmer1.id, crop_id=crops["Tomato"].id, expected_quantity=25.0),
            FarmerCrop(user_id=farmer1.id, crop_id=crops["Onion"].id, expected_quantity=15.0),
            FarmerCrop(user_id=farmer1.id, crop_id=crops["Banana"].id, expected_quantity=30.0),
        ])
    if db.query(FarmerCrop).filter(FarmerCrop.user_id == farmer2.id).count() == 0:
        db.add_all([
            FarmerCrop(user_id=farmer2.id, crop_id=crops["Tomato"].id, expected_quantity=20.0),
            FarmerCrop(user_id=farmer2.id, crop_id=crops["Paddy"].id, expected_quantity=40.0),
        ])

    if db.query(TransportCost).filter(TransportCost.user_id == farmer1.id).count() == 0:
        pollachi = mandi_by_name.get("Pollachi Regulated Market")
        cbe = mandi_by_name.get("Coimbatore MGR Wholesale Market")
        if pollachi:
            db.add(TransportCost(user_id=farmer1.id, mandi_id=pollachi.id, transport_cost_per_quintal=35.0, other_cost_per_quintal=20.0))
        if cbe:
            db.add(TransportCost(user_id=farmer1.id, mandi_id=cbe.id, transport_cost_per_quintal=110.0, other_cost_per_quintal=30.0))

    db.flush()

    # 7. Sample Price Alerts & Triggered Notifications for farmer1
    if db.query(PriceAlert).filter(PriceAlert.user_id == farmer1.id).count() == 0:
        cbe = mandi_by_name.get("Coimbatore MGR Wholesale Market")
        pollachi = mandi_by_name.get("Pollachi Regulated Market")
        alert1 = PriceAlert(
            user_id=farmer1.id,
            crop_id=crops["Tomato"].id,
            mandi_id=cbe.id if cbe else None,
            target_price=2400.0,
            condition="rises_above",
            is_active=True,
        )
        alert2 = PriceAlert(
            user_id=farmer1.id,
            crop_id=crops["Onion"].id,
            mandi_id=None,
            target_price=3200.0,
            condition="better_net_return",
            is_active=True,
        )
        alert3 = PriceAlert(
            user_id=farmer1.id,
            crop_id=crops["Banana"].id,
            mandi_id=pollachi.id if pollachi else None,
            target_price=2700.0,
            condition="target_reached",
            is_active=True,
        )
        db.add_all([alert1, alert2, alert3])
        db.commit()

        # Run real alert engine against today's verified prices so farmer1 gets genuine deduplicated notifications
        latest_verified = (
            db.query(MarketPrice)
            .filter(MarketPrice.verification_status == "verified", MarketPrice.price_date == date.today())
            .all()
        )
        for mp in latest_verified:
            evaluate_alerts_for_price(db, mp)
    else:
        db.commit()

    # 8. Sample Shared Transport Pool (Coimbatore district coordination demo)
    if db.query(SharedTransportPool).count() == 0:
        cbe = mandi_by_name.get("Coimbatore MGR Wholesale Market")
        if cbe and "Tomato" in crops:
            pool = SharedTransportPool(
                creator_user_id=farmer1.id,
                district="Coimbatore",
                crop_id=crops["Tomato"].id,
                mandi_id=cbe.id,
                target_date=date.today() + timedelta(days=1),
                estimated_total_truck_cost=2800.0,
                notes="Morning 6 AM mini-truck dispatch toward Coimbatore MGR market.",
                status="open",
            )
            db.add(pool)
            db.flush()
            db.add(SharedTransportParticipant(pool_id=pool.id, user_id=farmer1.id, quantity_quintals=25.0))
            db.add(SharedTransportParticipant(pool_id=pool.id, user_id=farmer2.id, quantity_quintals=15.0))
            db.commit()

    # 9. Demo Mandi Dealer + Buy Bids + Sample Ready Farmer Stock (explicitly flagged is_demo=True)
    if db.query(DealerProfile).count() == 0:
        cbe = mandi_by_name.get("Coimbatore MGR Wholesale Market")
        pollachi_m = mandi_by_name.get("Pollachi Uzhavar Sandhai")
        if cbe:
            dealer_user = Profile(
                email=None,
                password_hash=None,
                full_name="Muruganandam K (Demo Dealer)",
                phone="+919876500001",
                role="dealer",
                district="Coimbatore",
                village="RS Puram",
                preferred_language="ta",
                latitude=cbe.latitude,
                longitude=cbe.longitude,
                is_active=True,
                is_guest=False,
                pin_hash=hash_password("1234"),
            )
            db.add(dealer_user)
            db.flush()
            dp = DealerProfile(
                user_id=dealer_user.id,
                mandi_id=cbe.id,
                business_name="Sri Murugan Mandi Traders",
                licence_no="TN-CBE-DEMO-01",
                status="approved",
                is_demo=True,
            )
            db.add(dp)
            db.flush()

            valid_eod = datetime.utcnow() + timedelta(days=7)
            for crop_name, price_qtl, min_k, max_k in [
                ("Tomato", 2950.0, 50.0, 5000.0),
                ("Onion", 3450.0, 100.0, 8000.0),
                ("Banana", 2750.0, 100.0, 6000.0),
            ]:
                if crop_name in crops:
                    db.add(
                        BuyBid(
                            dealer_id=dp.id,
                            crop_id=crops[crop_name].id,
                            price_per_quintal=price_qtl,
                            min_qty_kg=min_k,
                            max_qty_kg=max_k,
                            valid_until=valid_eod,
                            is_active=True,
                            is_demo=True,
                        )
                    )
            if pollachi_m and "Tomato" in crops:
                dealer2 = Profile(
                    email=None,
                    password_hash=None,
                    full_name="Senthil Kumar (Demo Dealer)",
                    phone="+919876500002",
                    role="dealer",
                    district="Coimbatore",
                    village="Pollachi",
                    preferred_language="ta",
                    latitude=pollachi_m.latitude,
                    longitude=pollachi_m.longitude,
                    is_active=True,
                    is_guest=False,
                    pin_hash=hash_password("1234"),
                )
                db.add(dealer2)
                db.flush()
                dp2 = DealerProfile(
                    user_id=dealer2.id,
                    mandi_id=pollachi_m.id,
                    business_name="Pollachi Green Produce Co.",
                    licence_no="TN-POL-DEMO-02",
                    status="approved",
                    is_demo=True,
                )
                db.add(dp2)
                db.flush()
                db.add(
                    BuyBid(
                        dealer_id=dp2.id,
                        crop_id=crops["Tomato"].id,
                        price_per_quintal=2890.0,
                        min_qty_kg=50.0,
                        max_qty_kg=4000.0,
                        valid_until=valid_eod,
                        is_active=True,
                        is_demo=True,
                    )
                )
            db.commit()

    if db.query(FarmerStock).count() == 0 and "Tomato" in crops:
        db.add(
            FarmerStock(
                user_id=farmer2.id,
                crop_id=crops["Tomato"].id,
                quantity_kg=600.0,
                expected_price_per_quintal=2900.0,
                ready_date=date.today(),
                status="available",
            )
        )
        db.commit()
