"""MFA/2FA support using TOTP."""

import base64
import pyotp
import secrets
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.orm import Session

from app.database import Base


class UserMFA(Base):
    __tablename__ = "user_mfa"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, unique=True, nullable=False, index=True)
    secret = Column(String(255), nullable=False)
    is_enabled = Column(Boolean, default=False)
    backup_codes = Column(String(1000), nullable=True)
    created_at = Column(DateTime(timezone=True))
    verified_at = Column(DateTime(timezone=True), nullable=True)


def generate_totp_secret() -> str:
    """Generate a new TOTP secret."""
    return pyotp.random_base32()


def generate_backup_codes(count: int = 8) -> list[str]:
    """Generate backup codes for account recovery."""
    return [secrets.token_hex(8) for _ in range(count)]


def setup_mfa(user_id: int, db: Session) -> dict:
    """
    Set up MFA for a user.
    Returns the TOTP URI for QR code generation.
    """
    existing = db.query(UserMFA).filter(UserMFA.user_id == user_id).first()
    if existing and existing.is_enabled:
        return {"error": "MFA already enabled"}

    secret = generate_totp_secret()
    backup_codes = generate_backup_codes()
    backup_codes_hash = ";".join(backup_codes)

    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(name=f"hibacu-user-{user_id}", issuer_name="Hibacu")

    if existing:
        existing.secret = secret
        existing.backup_codes = backup_codes_hash
        existing.is_enabled = False
        existing.created_at = datetime.now(timezone.utc)
    else:
        mfa = UserMFA(
            user_id=user_id,
            secret=secret,
            backup_codes=backup_codes_hash,
            is_enabled=False,
            created_at=datetime.now(timezone.utc),
        )
        db.add(mfa)

    db.commit()
    return {
        "secret": secret,
        "uri": uri,
        "backup_codes": backup_codes,
    }


def verify_totp(user_id: int, token: str, db: Session) -> bool:
    """Verify a TOTP token and enable MFA if first verification."""
    mfa = db.query(UserMFA).filter(UserMFA.user_id == user_id).first()
    if not mfa or not mfa.secret:
        return False

    totp = pyotp.TOTP(mfa.secret)
    if totp.verify(token, valid_window=1):
        if not mfa.is_enabled:
            mfa.is_enabled = True
            mfa.verified_at = datetime.now(timezone.utc)
            db.commit()
        return True
    return False


def verify_backup_code(user_id: int, code: str, db: Session) -> bool:
    """Verify and consume a backup code."""
    mfa = db.query(UserMFA).filter(UserMFA.user_id == user_id).first()
    if not mfa or not mfa.backup_codes:
        return False

    codes = mfa.backup_codes.split(";")
    for i, stored_code in enumerate(codes):
        if secrets.compare_digest(stored_code.lower(), code.lower()):
            codes.pop(i)
            mfa.backup_codes = ";".join(codes) if codes else ""
            db.commit()
            return True
    return False


def disable_mfa(user_id: int, db: Session) -> bool:
    """Disable MFA for a user."""
    mfa = db.query(UserMFA).filter(UserMFA.user_id == user_id).first()
    if not mfa:
        return False
    db.delete(mfa)
    db.commit()
    return True


def is_mfa_enabled(user_id: int, db: Session) -> bool:
    """Check if MFA is enabled for a user."""
    mfa = db.query(UserMFA).filter(UserMFA.user_id == user_id).first()
    return mfa is not None and mfa.is_enabled
