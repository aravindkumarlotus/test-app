"""User routes — profile management."""

import os
import re
import uuid
import hashlib
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, File, UploadFile
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.config import DEBUG
from app.models.user import User
from app.models.user_church_role import UserChurchRole
from app.models.role import Role
from app.models.church import Church
from app.schemas.schemas import UserUpdate
from app.services.member_service import update_user

router = APIRouter(prefix="/api/users", tags=["Users"])

UPLOAD_DIR = Path("uploads/avatars")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
MAX_SIZE = 5 * 1024 * 1024  # 5MB

MAGIC_BYTES = {
    b"\xff\xd8\xff": "jpg",
    b"\x89PNG\r\n\x1a\n": "png",
    b"GIF87a": "gif",
    b"GIF89a": "gif",
    b"RIFF": "webp",  # WebP starts with RIFF....WEBP
}


def _detect_file_type(contents: bytes) -> str | None:
    """Detect file type from magic bytes."""
    for magic, ext in MAGIC_BYTES.items():
        if contents.startswith(magic):
            return ext
    if contents.startswith(b"RIFF") and len(contents) > 12:
        if contents[8:12] == b"WEBP":
            return "webp"
    return None


def _sanitize_filename(filename: str) -> str:
    """Remove all non-alphanumeric characters from filename."""
    name = os.path.basename(filename)
    name = re.sub(r"[^\w\-.]", "_", name)
    name = re.sub(r"\.+", ".", name)
    return name[:255]


@router.get("/me")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get current user profile with church roles."""
    ucrs = (
        db.query(UserChurchRole)
        .options(joinedload(UserChurchRole.role), joinedload(UserChurchRole.church))
        .filter(UserChurchRole.user_id == user.id)
        .all()
    )
    churches = [
        {"church_id": ucr.church_id, "church_name": ucr.church.name if ucr.church else "", "role": ucr.role.name if ucr.role else ""}
        for ucr in ucrs
    ]
    return {
        "id": user.id,
        "name": user.name,
        "family_name": user.family_name,
        "email": user.email,
        "phone": user.phone,
        "avatar_url": user.avatar_url,
        "is_active": user.is_active,
        "is_superadmin": user.is_superadmin,
        "churches": churches,
    }


@router.put("/me")
def update_me(
    data: UserUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updated = update_user(int(user.id), data, db)  # type: ignore[arg-type]
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "id": updated.id,
        "name": updated.name,
        "family_name": updated.family_name,
        "email": updated.email,
        "phone": updated.phone,
        "avatar_url": updated.avatar_url,
    }


@router.post("/me/avatar")
def upload_avatar(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content_type = file.content_type or ""
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type '{content_type}'. Allowed: {', '.join(sorted(ALLOWED_MIME_TYPES))}"
        )

    contents = file.file.read()
    if len(contents) > MAX_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Maximum size: {MAX_SIZE // (1024*1024)}MB"
        )
    if len(contents) < 12:
        raise HTTPException(status_code=400, detail="File too small or corrupted")

    detected_ext = _detect_file_type(contents)
    if not detected_ext:
        raise HTTPException(status_code=400, detail="Unable to verify file type. Upload a valid image.")

    detected_type = f"image/{detected_ext}"
    if detected_type != content_type:
        if not (content_type == "image/jpeg" and detected_ext == "jpg"):
            raise HTTPException(
                status_code=400,
                detail=f"File content doesn't match declared type. Expected {content_type}, detected {detected_type}"
            )

    secure_filename = f"avatar_{user.id}_{uuid.uuid4().hex[:16]}.{detected_ext}"
    filepath = (UPLOAD_DIR / secure_filename).resolve()
    
    if UPLOAD_DIR.resolve() not in filepath.parents and filepath != UPLOAD_DIR / secure_filename:
        raise HTTPException(status_code=400, detail="Invalid file path")

    with open(filepath, "wb") as f:
        f.write(contents)

    old_avatar = user.avatar_url
    avatar_url = f"/uploads/avatars/{secure_filename}"
    user.avatar_url = avatar_url  # type: ignore[assignment]
    db.commit()

    if old_avatar and str(old_avatar) != avatar_url:  # type: ignore[truthy-ambiguous]
        old_path = UPLOAD_DIR / old_avatar.split("/")[-1]
        try:
            if old_path.exists():
                old_path.unlink()
        except OSError:
            pass

    return {"avatar_url": avatar_url}
