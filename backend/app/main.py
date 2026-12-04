from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database import Base, engine, SessionLocal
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
)


@asynccontextmanager
async def lifespan(app: FastAPI):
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


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database_mode": "postgresql" if "postgres" in settings.DATABASE_URL else "sqlite_local_demo",
        "govt_api_configured": bool(settings.DATA_GOV_IN_API_KEY),
        "fcm_configured": bool(settings.FCM_SERVER_KEY),
    }
