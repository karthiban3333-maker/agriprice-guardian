from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database import Base, engine, SessionLocal
from app.services.firebase_bridge import get_firebase_status
from app.services.seed_data import seed_database
from app.routes import (
    auth,
    crops,
    mandis,
    prices,
    profit,
    predictions,
    anomalies,
    alerts,
    notifications,
    farmer,
    admin,
    advisor,
    weather,
    group_sell,
    dealer,
    stock,
)


def _ensure_local_sqlite_schema() -> None:
    """Safely upgrade older local SQLite dev tables without wiping user data."""
    if not settings.DATABASE_URL.startswith("sqlite"):
        return
    with engine.begin() as conn:
        cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(profiles)").fetchall()}
        if cols:
            if "is_guest" not in cols:
                conn.exec_driver_sql("ALTER TABLE profiles ADD COLUMN is_guest BOOLEAN NOT NULL DEFAULT 0")
            if "pin_hash" not in cols:
                conn.exec_driver_sql("ALTER TABLE profiles ADD COLUMN pin_hash VARCHAR(255)")
            if "pin_failed_attempts" not in cols:
                conn.exec_driver_sql("ALTER TABLE profiles ADD COLUMN pin_failed_attempts INTEGER NOT NULL DEFAULT 0")
            if "pin_locked_until" not in cols:
                conn.exec_driver_sql("ALTER TABLE profiles ADD COLUMN pin_locked_until DATETIME")

        bid_cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(buy_bids)").fetchall()}
        if bid_cols:
            if "grade" not in bid_cols:
                conn.exec_driver_sql("ALTER TABLE buy_bids ADD COLUMN grade VARCHAR(10) NOT NULL DEFAULT 'ANY'")
            if "price_a" not in bid_cols:
                conn.exec_driver_sql("ALTER TABLE buy_bids ADD COLUMN price_a FLOAT")
            if "price_b" not in bid_cols:
                conn.exec_driver_sql("ALTER TABLE buy_bids ADD COLUMN price_b FLOAT")
            if "price_c" not in bid_cols:
                conn.exec_driver_sql("ALTER TABLE buy_bids ADD COLUMN price_c FLOAT")

        stock_cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(farmer_stocks)").fetchall()}
        if stock_cols:
            if "grade" not in stock_cols:
                conn.exec_driver_sql("ALTER TABLE farmer_stocks ADD COLUMN grade VARCHAR(10) NOT NULL DEFAULT 'B'")
            if "photo_path" not in stock_cols:
                conn.exec_driver_sql("ALTER TABLE farmer_stocks ADD COLUMN photo_path VARCHAR(500)")
            if "photo_required" not in stock_cols:
                conn.exec_driver_sql("ALTER TABLE farmer_stocks ADD COLUMN photo_required BOOLEAN NOT NULL DEFAULT 0")

        mandi_cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(mandis)").fetchall()}
        if mandi_cols and "contact_phone" not in mandi_cols:
            conn.exec_driver_sql("ALTER TABLE mandis ADD COLUMN contact_phone VARCHAR(30)")

        int_cols = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(interests)").fetchall()}
        if int_cols:
            if "token_no" not in int_cols:
                conn.exec_driver_sql("ALTER TABLE interests ADD COLUMN token_no INTEGER")
            if "slot_date" not in int_cols:
                conn.exec_driver_sql("ALTER TABLE interests ADD COLUMN slot_date DATE")
            if "slot_label" not in int_cols:
                conn.exec_driver_sql("ALTER TABLE interests ADD COLUMN slot_label VARCHAR(50)")
            if "quality_status" not in int_cols:
                conn.exec_driver_sql("ALTER TABLE interests ADD COLUMN quality_status VARCHAR(30) NOT NULL DEFAULT 'pending'")
            if "final_grade" not in int_cols:
                conn.exec_driver_sql("ALTER TABLE interests ADD COLUMN final_grade VARCHAR(10)")
            if "final_price" not in int_cols:
                conn.exec_driver_sql("ALTER TABLE interests ADD COLUMN final_price FLOAT")
            if "downgrade_reason" not in int_cols:
                conn.exec_driver_sql("ALTER TABLE interests ADD COLUMN downgrade_reason VARCHAR(30)")


@asynccontextmanager
async def lifespan(app: FastAPI):
    _ensure_local_sqlite_schema()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "AgriPrice Guardian — AI-Powered Local Market Intelligence and Farmer Profit Protection Platform. "
        "Provides role-based Farmer and Administrator APIs, Haversine mandi discovery, profit optimization, "
        "RandomForest time-series price forecasting, Z-score market glut detection, and deduplicated alerts."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(crops.router)
app.include_router(mandis.router)
app.include_router(prices.router)
app.include_router(profit.router)
app.include_router(predictions.router)
app.include_router(anomalies.router)
app.include_router(alerts.router)
app.include_router(notifications.router)
app.include_router(farmer.router)
app.include_router(admin.router)
app.include_router(advisor.router)
app.include_router(weather.router)
app.include_router(group_sell.router)
app.include_router(dealer.router)
app.include_router(stock.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database_mode": "postgresql" if "postgres" in settings.DATABASE_URL else "sqlite_local_demo",
        "govt_api_configured": bool(settings.DATA_GOV_IN_API_KEY),
        "fcm_configured": bool(settings.FCM_SERVER_KEY),
        "firebase": get_firebase_status(),
    }
