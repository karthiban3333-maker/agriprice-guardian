import os
import warnings
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


_DEFAULT_DEV_SECRET = "agriprice-guardian-local-dev-secret-change-in-production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "AgriPrice Guardian API"
    APP_VERSION: str = "2.1.0"
    ENVIRONMENT: str = "development"

    # Database: defaults to local SQLite for zero-config hackathon demo;
    # set DATABASE_URL to Supabase PostgreSQL URI in production.
    DATABASE_URL: str = "sqlite:///./agriprice_guardian.db"

    # JWT Authentication (read from SECRET_KEY env var)
    SECRET_KEY: str = os.getenv("SECRET_KEY", _DEFAULT_DEV_SECRET)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # Admin default: 24 hours
    FARMER_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 30  # Farmer & Dealer sessions: 30 days
    ADMIN_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # Admin sessions: 24 hours

    # Phone OTP & SMS Provider (console | fast2sms | msg91)
    SMS_PROVIDER: str = "console"
    DEMO_OTP: str = ""
    OTP_EXPIRY_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 5
    OTP_RATE_LIMIT_PER_WINDOW: int = 5
    OTP_RATE_WINDOW_MINUTES: int = 15
    FAST2SMS_API_KEY: str = ""
    MSG91_AUTH_KEY: str = ""
    MSG91_TEMPLATE_ID: str = ""

    # Supabase Integration (server-side only)
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "stock-photos"

    # Official Government API (data.gov.in AGMARKNET) - strictly server-side
    DATA_GOV_IN_API_KEY: str = ""
    DATA_GOV_IN_RESOURCE_ID: str = "9ef84268-d588-465a-a308-a864a43d0070"

    # Firebase Integration (agri-c33a1)
    FIREBASE_PROJECT_ID: str = "agri-c33a1"
    FIREBASE_SERVICE_ACCOUNT_JSON: str = ""
    FIREBASE_STORAGE_BUCKET: str = ""
    FCM_SERVER_KEY: str = ""

    # Protected stock photo storage (non-public local fallback + 2 MB cap)
    PHOTO_STORAGE_DIR: str = "./private_uploads/stock_photos"
    MAX_STOCK_PHOTO_BYTES: int = 2 * 1024 * 1024

    # Preconfigured Admin Initialization
    DEFAULT_ADMIN_EMAIL: str = "admin@agriprice.in"
    DEFAULT_ADMIN_PASSWORD: str = "Admin@2026!"
    DEFAULT_ADMIN_NAME: str = "AgriPrice System Admin"

    # CORS (includes Firebase Hosting domains)
    CORS_ORIGINS: str = (
        "https://agri-c33a1.web.app,"
        "https://agri-c33a1.firebaseapp.com,"
        "http://localhost:5173,"
        "http://127.0.0.1:5173,"
        "http://localhost:4173"
    )

    # CSV upload limits (5 MB)
    MAX_CSV_SIZE_BYTES: int = 5 * 1024 * 1024

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
if settings.SECRET_KEY == _DEFAULT_DEV_SECRET and settings.ENVIRONMENT.lower() != "development":
    warnings.warn("SECRET_KEY env var is using the fallback dev value in a non-development environment!", RuntimeWarning)
