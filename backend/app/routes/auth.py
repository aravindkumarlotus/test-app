"""Auth routes — register, login, refresh, logout, join church."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import Optional

from app.dependencies import get_db
from app.core.security import get_current_user, decode_token, create_access_token, create_refresh_token
from app.core.redis_client import is_rate_limited, blacklist_token
from app.core.config import IS_PRODUCTION, ACCESS_TOKEN_EXPIRE_MINUTES, REFRESH_TOKEN_EXPIRE_DAYS
from app.schemas.schemas import (
    RegisterRequest, LoginRequest, TokenRefreshRequest, JoinChurchRequest,
)
from app.services.auth_service import (
    register_user, login_user, refresh_access_token, logout_user, join_church_by_code,
)


router = APIRouter(prefix="/api/auth", tags=["Authentication"])

LOGIN_RATE_LIMIT = 5
LOGIN_WINDOW = 300
BRUTE_FORCE_PREFIX = "brute:"

COOKIE_SECURE = IS_PRODUCTION
COOKIE_SAMESITE = "none" if IS_PRODUCTION else "lax"
COOKIE_HTTPONLY = True


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    """Set httpOnly cookies for access and refresh tokens."""
    access_max_age = ACCESS_TOKEN_EXPIRE_MINUTES * 60
    refresh_max_age = REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    
    response.set_cookie(
        key="access_token",
        value=access_token,
        max_age=access_max_age,
        httponly=COOKIE_HTTPONLY,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        max_age=refresh_max_age,
        httponly=COOKIE_HTTPONLY,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    """Clear authentication cookies."""
    response.delete_cookie(key="access_token", path="/")
    response.delete_cookie(key="refresh_token", path="/")


@router.post("/register")
def register(data: RegisterRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    ip = _get_client_ip(request)
    if is_rate_limited(f"{BRUTE_FORCE_PREFIX}reg:{ip}", max_requests=10, window=3600):
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many registration attempts. Please try again later."},
            headers={"Retry-After": "3600"}
        )
    
    result = register_user(data, db)
    if result is None:
        return JSONResponse(
            status_code=400,
            content={"detail": "Email already registered. Please try signing in instead."}
        )
    
    _set_auth_cookies(response, result["access_token"], result["refresh_token"])
    return result


@router.post("/login")
def login(data: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    ip = _get_client_ip(request)
    login_key = f"{BRUTE_FORCE_PREFIX}login:{ip}"
    
    if is_rate_limited(login_key, max_requests=LOGIN_RATE_LIMIT, window=LOGIN_WINDOW):
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many login attempts. Please wait before trying again."},
            headers={"Retry-After": str(LOGIN_WINDOW)}
        )
    
    result = login_user(data, db, request_ip=ip)
    if result is None:
        return JSONResponse(
            status_code=401,
            content={"detail": "Invalid email or password"}
        )
    
    _set_auth_cookies(response, result["access_token"], result["refresh_token"])
    return result


@router.post("/refresh")
def refresh(
    response: Response,
    request: Request,
    refresh_token: Optional[str] = None,
    db: Session = Depends(get_db),
):
    if not refresh_token:
        refresh_token = request.cookies.get("refresh_token")
    
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token required")
    
    ip = _get_client_ip(request)
    refresh_key = f"{BRUTE_FORCE_PREFIX}refresh:{ip}"
    
    if is_rate_limited(refresh_key, max_requests=10, window=3600):
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many refresh attempts."},
            headers={"Retry-After": "3600"}
        )
    
    result = refresh_access_token(refresh_token, db)
    if result is None:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
    
    _set_auth_cookies(response, result["access_token"], result.get("refresh_token", ""))
    return result


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    access_token = request.cookies.get("access_token")
    if access_token:
        try:
            payload = decode_token(access_token)
            jti = payload.get("jti", "")
            if jti:
                blacklist_token(jti)
        except HTTPException:
            pass
    
    refresh_token = request.cookies.get("refresh_token")
    if refresh_token:
        try:
            payload = decode_token(refresh_token)
            jti = payload.get("jti", "")
            if jti:
                blacklist_token(jti, ttl_seconds=86400)
        except HTTPException:
            pass
    
    _clear_auth_cookies(response)
    return {"message": "Logged out successfully"}


@router.post("/join-church")
def join_church(
    data: JoinChurchRequest,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = join_church_by_code(user.id, data.invite_code, db)
    if result is None:
        raise HTTPException(status_code=404, detail="Invalid invite code")
    return result
