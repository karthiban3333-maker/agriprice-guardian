from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "AgriPrice Guardian API"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"

    # Database: defaults to local SQLite for zero-config hackathon demo;
    # set DATABASE_URL to Supabase PostgreSQL URI in production.
    DATABASE_URL: str = "sqlite:///./agriprice_guardian.db"

    # JWT Authentication
    SECRET_KEY: str = "agriprice-guardian-local-dev-secret-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # Optional Supabase Integration (server-side only)
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""

    # Optional Official Government API (data.gov.in AGMARKNET) - strictly server-side
    DATA_GOV_IN_API_KEY: str = ""
    DATA_GOV_IN_RESOURCE_ID: str = "9ef84268-d588-465a-a308-a864a43d0070"

    # Optional Firebase Cloud Messaging
    FCM_SERVER_KEY: str = ""

    # Preconfigured Admin Initialization
    DEFAULT_ADMIN_EMAIL: str = "admin@agriprice.in"
    DEFAULT_ADMIN_PASSWORD: str = "Admin@2026!"
    DEFAULT_ADMIN_NAME: str = "AgriPrice System Admin"

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"

    # CSV upload limits (5 MB)
    MAX_CSV_SIZE_BYTES: int = 5 * 1024 * 1024

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
