import os
import re
from typing import List
from dotenv import load_dotenv

load_dotenv()

# Validate required environment variables at startup
_env_secret = os.getenv("SECRET_KEY")
if not _env_secret or _env_secret.startswith("CHANGE_ME") or len(_env_secret) < 32:
    raise RuntimeError(
        "SECRET_KEY must be set to a secure random string of at least 32 characters. "
        "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(64))\""
    )

_env_db_url = os.getenv("DATABASE_URL")
if not _env_db_url:
    raise RuntimeError("DATABASE_URL must be set in environment variables.")

ALLOWED_SCHEMES = {"postgresql", "postgres"}
_db_scheme = _env_db_url.split("://")[0].lower()
if _db_scheme not in ALLOWED_SCHEMES:
    raise RuntimeError(f"DATABASE_URL must use postgresql:// scheme, got: {_db_scheme}")

SECRET_KEY: str = _env_secret
ALGORITHM: str = os.getenv("ALGORITHM", "HS256")

if ALGORITHM not in ("HS256", "HS384", "HS512", "RS256"):
    raise ValueError(f"Unsupported ALGORITHM: {ALGORITHM}")

DATABASE_URL: str = _env_db_url
REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
REFRESH_TOKEN_EXPIRE_DAYS: int = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))

# Production check
ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").lower()
IS_PRODUCTION = ENVIRONMENT == "production"
DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"

# Prevent accidental debug mode in production
if IS_PRODUCTION and DEBUG:
    raise RuntimeError("DEBUG mode cannot be enabled in production ENVIRONMENT=production")

_cors_raw = os.getenv("CORS_ORIGINS", "")
CORS_ORIGINS: List[str] = [o.strip() for o in _cors_raw.split(",") if o.strip()]
if not CORS_ORIGINS:
    raise RuntimeError("CORS_ORIGINS must be set in environment variables.")
