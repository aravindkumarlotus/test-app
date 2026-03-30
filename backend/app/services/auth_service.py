"""Authentication service — register, login, refresh, logout, join church."""

import secrets
import re
from sqlalchemy.orm import Session, joinedload

from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.core.redis_client import blacklist_token, clear_login_attempts, record_login_attempt
from app.models.user import User
from app.models.role import Role
from app.models.church import Church
from app.models.user_church_role import UserChurchRole
from app.schemas.schemas import RegisterRequest, LoginRequest


# Password strength validation
PASSWORD_MIN_LENGTH = 8
PASSWORD_COMPLEXITY_REGEX = re.compile(
    r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]"
)


def _validate_password_strength(password: str) -> tuple[bool, str]:
    """Validate password strength. Returns (is_valid, error_message)."""
    if len(password) < PASSWORD_MIN_LENGTH:
        return False, f"Password must be at least {PASSWORD_MIN_LENGTH} characters"
    if not re.search(r"[A-Za-z]", password):
        return False, "Password must contain at least one letter"
    if not re.search(r"[0-9]", password):
        return False, "Password must contain at least one digit"
    return True, ""


def register_user(data: RegisterRequest, db: Session) -> dict | None:
    """Register a new user."""
    existing = db.query(User).filter(User.email == data.email.lower().strip()).first()
    if existing:
        return None

    is_valid, _error = _validate_password_strength(data.password)
    if not is_valid:
        return None

    user = User(
        name=data.name.strip(),
        email=data.email.lower().strip(),
        password_hash=hash_password(data.password),
        phone=data.phone.strip() if data.phone else None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    access = create_access_token({"user_id": user.id, "email": user.email})
    refresh = create_refresh_token({"user_id": user.id})

    return {
        "access_token": access,
        "refresh_token": refresh,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "avatar_url": user.avatar_url,
            "is_active": user.is_active,
            "is_superadmin": user.is_superadmin,
        },
    }


def login_user(data: LoginRequest, db: Session, request_ip: str = "") -> dict | None:
    """Authenticate user and return tokens. Returns None on failure."""
    email = data.email.lower().strip()
    
    user = db.query(User).filter(User.email == email, User.is_active == True).first()
    if not user or not verify_password(data.password, user.password_hash):  # type: ignore[arg-type]
        record_login_attempt(request_ip)
        return None

    clear_login_attempts(request_ip)

    ucrs = (
        db.query(UserChurchRole)
        .options(joinedload(UserChurchRole.role), joinedload(UserChurchRole.church))
        .filter(UserChurchRole.user_id == user.id)
        .all()
    )
    churches = [
        {
            "church_id": ucr.church_id,
            "church_name": ucr.church.name if ucr.church else "Unknown",
            "role": ucr.role.name if ucr.role else "Unknown",
        }
        for ucr in ucrs
    ]

    access = create_access_token({"user_id": user.id, "email": user.email})
    refresh = create_refresh_token({"user_id": user.id})

    return {
        "access_token": access,
        "refresh_token": refresh,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "avatar_url": user.avatar_url,
            "is_active": user.is_active,
            "is_superadmin": user.is_superadmin,
            "churches": churches,
        },
    }


def refresh_access_token(refresh_token: str, db: Session) -> dict | None:
    """
    Issue new access token from a valid refresh token.
    Implements refresh token rotation: invalidates old token and issues new one.
    """
    payload = decode_token(refresh_token)
    if payload.get("type") != "refresh":
        return None

    old_jti = payload.get("jti", "")
    if old_jti:
        blacklist_token(old_jti, ttl_seconds=86400)

    user_id = payload.get("user_id")
    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        return None

    new_access = create_access_token({"user_id": user.id, "email": user.email})
    new_refresh = create_refresh_token({"user_id": user.id})
    
    return {"access_token": new_access, "refresh_token": new_refresh, "token_type": "bearer"}


def logout_user(user_id: int) -> dict:
    """Mark user logout (could extend to invalidate all user sessions)."""
    return {"message": "Logged out successfully"}


def join_church_by_code(user_id: int, invite_code: str, db: Session) -> dict | None:
    """Join a church using its invite code. Assigns 'Member' role."""
    church = db.query(Church).filter(Church.invite_code == invite_code.upper()).first()
    if not church:
        return None

    # Check if already a member
    existing = (
        db.query(UserChurchRole)
        .filter(
            UserChurchRole.user_id == user_id,
            UserChurchRole.church_id == church.id,
        )
        .first()
    )
    if existing:
        return {"message": "Already a member of this church", "church_id": church.id}

    member_role = db.query(Role).filter(Role.name == "Member").first()
    if not member_role:
        return None

    ucr = UserChurchRole(
        user_id=user_id,
        church_id=church.id,
        role_id=member_role.id,
    )
    db.add(ucr)
    db.commit()

    return {
        "message": "Successfully joined church",
        "church_id": church.id,
        "church_name": church.name,
        "role": "Member",
    }
