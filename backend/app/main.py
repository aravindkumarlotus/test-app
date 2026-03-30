"""Hibacu – Church Community Management SaaS API."""

import logging
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from sqlalchemy import text

from app.core.config import CORS_ORIGINS, DEBUG, IS_PRODUCTION
from app.database import engine, SessionLocal
from app.core.redis_client import get_redis

logging.basicConfig(
    level=logging.DEBUG if DEBUG else logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("hibacu")

# Import all models so Base.metadata knows about them
import app.models  # noqa: F401

# Import routers
from app.routes import (
    auth, users, churches, members, families,
    events, committees, feed, prayers,
    chat, notifications, announcements, extras, admin,
    bible, donations,
)


@asynccontextmanager
async def lifespan(application: FastAPI):
    """Startup / shutdown lifecycle."""
    logger.info("Starting Hibacu API...")
    yield
    logger.info("Shutting down Hibacu API...")


app = FastAPI(
    title="Hibacu API",
    description="Church Community Management SaaS Platform",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if DEBUG else None,
    redoc_url="/redoc" if DEBUG else None,
    openapi_url="/openapi.json" if DEBUG else None,
)


# ---------------------------------------------------------------------------
# Middleware
# ---------------------------------------------------------------------------

@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    """Add request ID to all requests for tracing."""
    request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
    request.state.request_id = request_id
    
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log all requests with timing and request ID."""
    request_id = getattr(request.state, "request_id", "unknown")
    start = time.time()
    
    try:
        response = await call_next(request)
        elapsed = time.time() - start
        logger.info(
            "%s %s → %s (%.3fs) [req_id=%s]",
            request.method,
            request.url.path,
            response.status_code,
            elapsed,
            request_id
        )
    except Exception as e:
        logger.error(
            "Request failed: %s %s - %s [req_id=%s]",
            request.method,
            request.url.path,
            str(e),
            request_id
        )
        raise
    
    return response


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Add security headers to all responses."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    return response


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    request_id = getattr(request.state, "request_id", "unknown")
    logger.error(
        "Unhandled exception [req_id=%s]: %s - %s",
        request_id,
        type(exc).__name__,
        str(exc),
        exc_info=True
    )
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "request_id": request_id
        }
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)


# ---------------------------------------------------------------------------
# Register routers
# ---------------------------------------------------------------------------

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(churches.router)
app.include_router(members.router)
app.include_router(families.router)
app.include_router(events.router)
app.include_router(committees.router)
app.include_router(feed.router)
app.include_router(prayers.router)
app.include_router(chat.router)
app.include_router(notifications.router)
app.include_router(announcements.router)
app.include_router(extras.router)
app.include_router(admin.router)
app.include_router(bible.router)
app.include_router(donations.router)


# ---------------------------------------------------------------------------
# Health Checks
# ---------------------------------------------------------------------------

@app.get("/")
def root():
    return {"status": "ok", "service": "Hibacu API", "version": "1.0.0"}


@app.get("/health")
def health_check():
    """Basic health check."""
    return {"status": "ok"}


@app.get("/health/ready")
def readiness_check():
    """
    Readiness check - verifies all dependencies are available.
    Use this for Kubernetes readiness probes.
    """
    checks = {
        "database": False,
        "redis": False,
    }
    
    # Check database
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
        checks["database"] = True
    except Exception as e:
        logger.warning("Database health check failed: %s", str(e))
    
    # Check Redis
    try:
        redis = get_redis()
        if redis:
            redis.ping()
            checks["redis"] = True
    except Exception as e:
        logger.warning("Redis health check failed: %s", str(e))
    
    all_healthy = all(checks.values())
    
    return JSONResponse(
        status_code=200 if all_healthy else 503,
        content={
            "status": "healthy" if all_healthy else "degraded",
            "checks": checks,
            "version": "1.0.0"
        }
    )


@app.get("/health/live")
def liveness_check():
    """
    Liveness check - verifies the application is running.
    Use this for Kubernetes liveness probes.
    """
    return {"status": "alive"}


@app.get("/api/health")
def api_health():
    return {"status": "ok"}


# ---------------------------------------------------------------------------
# Static Files
# ---------------------------------------------------------------------------

@app.get("/uploads/avatars/{filename}")
def serve_avatar(filename: str):
    """Serve uploaded avatars with path traversal protection."""
    # Sanitize filename
    safe_filename = "".join(c for c in filename if c.isalnum() or c in ".-_")
    if safe_filename != filename:
        raise HTTPException(status_code=400, detail="Invalid filename")
    
    filepath = Path("uploads/avatars") / safe_filename
    
    # Ensure it's within the uploads directory
    try:
        filepath = filepath.resolve()
        uploads_dir = Path("uploads/avatars").resolve()
        if not str(filepath).startswith(str(uploads_dir)):
            raise HTTPException(status_code=400, detail="Invalid file path")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid file path")
    
    if filepath.exists():
        return FileResponse(filepath)
    raise HTTPException(status_code=404, detail="File not found")
