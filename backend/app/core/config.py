from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import AliasChoices, Field, field_validator


class Settings(BaseSettings):
    APP_NAME: str = "DoxPDF"
    ENV: str = "development"
    DATABASE_URL: str

    # Auth — accepts SECRET_KEY or JWT_SECRET_KEY in .env
    # Generate with: openssl rand -hex 32
    SECRET_KEY: str = Field(
        validation_alias=AliasChoices("SECRET_KEY", "JWT_SECRET_KEY"),
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080   # 7 days

    @field_validator("SECRET_KEY")
    @classmethod
    def _secret_key_must_be_strong(cls, v: str) -> str:
        weak = {"", "CHANGE-ME", "CHANGE-ME-IN-PRODUCTION-use-openssl-rand-hex-32"}
        if not v or len(v) < 32 or v in weak or v.startswith("CHANGE"):
            raise ValueError(
                "SECRET_KEY is insecure or too short (min 32 chars). "
                "Generate one with: openssl rand -hex 32"
            )
        return v

    # Redis / Celery
    REDIS_URL: str = "redis://localhost:6379/0"

    # Storage
    STORAGE_MODE: str = "local"
    LOCAL_STORAGE_PATH: str = "./temp_storage"
    R2_ENDPOINT_URL: str = ""
    R2_ACCESS_KEY_ID: str = ""
    R2_SECRET_ACCESS_KEY: str = ""
    R2_BUCKET_NAME: str = "pdf-temp"

    # AI / External
    GEMINI_API_KEY: str = ""

    # CORS
    CORS_ORIGINS: str = "http://localhost:3000"

    # Google OAuth
    GOOGLE_CLIENT_ID: str = ""

    # Refresh tokens
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Email (for password reset) — optional in dev
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    FROM_EMAIL: str = "noreply@doxpdf.com"

    # Frontend base URL (for reset links)
    FRONTEND_URL: str = "http://localhost:3000"

    # Limits (defaults; actual plan limits live in core/limits.py)
    FILE_TTL_MINUTES: int = 10             # 10-min auto-purge (matches advertised privacy guarantee)
    MAX_FILE_SIZE_MB: int = 500           # hard server cap

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()