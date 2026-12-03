import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    """Application configuration loaded from environment variables."""

    SECRET_KEY = os.getenv("FLASK_SECRET_KEY", "dev-only-change-in-production")
    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    PORT = int(os.getenv("PORT", "5000"))
    MAX_CONTENT_LENGTH = 12 * 1024 * 1024  # 12 MB HTTP body limit

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]

    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip()

    FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "").strip()
    FIREBASE_SERVICE_ACCOUNT_JSON = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
    GOOGLE_APPLICATION_CREDENTIALS = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    REQUIRE_FIREBASE_AUTH = (
        os.getenv("REQUIRE_FIREBASE_AUTH", "").strip().lower() in ("1", "true", "yes")
        or FLASK_ENV == "production"
    )

    RATELIMIT_DEFAULT = os.getenv("RATELIMIT_DEFAULT", "120 per hour")
    RATELIMIT_AI = os.getenv("RATELIMIT_AI", "30 per minute")
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")

    # Integration readiness flags (never expose actual values in API responses)
    GEMINI_CONFIGURED = bool(GEMINI_API_KEY)
    FIREBASE_CONFIGURED = bool(
        FIREBASE_PROJECT_ID or FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS
    )
