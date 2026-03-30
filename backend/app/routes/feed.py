"""Social feed routes — posts, comments, likes, attachments."""

import os
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_church_membership
from app.models.user import User
from app.models.feed import FeedPost, FeedComment, FeedLike, FeedAttachment
from app.models.notification import Notification
from app.schemas.schemas import FeedPostCreate, FeedCommentCreate
from pydantic import BaseModel

router = APIRouter(prefix="/api/feed", tags=["Feed"])


class CreatePostRequest(BaseModel):
    content: str

MAX_IMAGE_SIZE = 10 * 1024 * 1024  # 10MB
MAX_VIDEO_SIZE = 100 * 1024 * 1024  # 100MB
MAX_VIDEO_DURATION = 60  # 1 minute in seconds

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}


def get_file_type(mime_type: str) -> str:
    if mime_type in ALLOWED_IMAGE_TYPES:
        return "image"
    if mime_type in ALLOWED_VIDEO_TYPES:
        return "video"
    return "other"


@router.get("/{church_id}")
def list_posts(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=50),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    post_ids_subquery = (
        db.query(FeedPost.id)
        .filter(FeedPost.church_id == church_id)
        .order_by(FeedPost.created_at.desc())
    ).offset((page - 1) * per_page).limit(per_page).subquery()
    
    total = db.query(func.count(FeedPost.id)).filter(FeedPost.church_id == church_id).scalar() or 0
    
    posts = (
        db.query(FeedPost)
        .options(
            joinedload(FeedPost.author),
            joinedload(FeedPost.attachments),
        )
        .filter(FeedPost.id.in_(db.query(post_ids_subquery)))
        .order_by(FeedPost.created_at.desc())
        .all()
    )
    
    post_ids = [p.id for p in posts]
    
    like_counts = dict(
        db.query(FeedLike.post_id, func.count(FeedLike.id))
        .filter(FeedLike.post_id.in_(post_ids))
        .group_by(FeedLike.post_id)
        .all()
    )
    
    comment_counts = dict(
        db.query(FeedComment.post_id, func.count(FeedComment.id))
        .filter(FeedComment.post_id.in_(post_ids))
        .group_by(FeedComment.post_id)
        .all()
    )
    
    user_likes = set(
        r[0] for r in db.query(FeedLike.post_id)
        .filter(FeedLike.post_id.in_(post_ids), FeedLike.user_id == user.id)
        .all()
    )
    
    result = []
    for p in posts:
        attachments = [
            {"id": a.id, "file_url": a.file_url, "file_type": a.file_type, "file_name": a.file_name}
            for a in p.attachments
        ]
        result.append({
            "id": p.id, "church_id": p.church_id, "user_id": p.user_id,
            "author_name": p.author.name if p.author else None,
            "content": p.content,
            "like_count": like_counts.get(p.id, 0),
            "comment_count": comment_counts.get(p.id, 0),
            "is_liked": p.id in user_likes,
            "attachments": attachments,
            "created_at": p.created_at.isoformat() if p.created_at else None,
        })
    return {"items": result, "total": total, "page": page, "per_page": per_page}


@router.post("/{church_id}")
def create_post(
    church_id: int,
    data: CreatePostRequest,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Create a post. Attachments can be added via separate endpoint."""
    post = FeedPost(church_id=church_id, user_id=user.id, content=data.content)
    db.add(post)
    db.commit()
    db.refresh(post)
    return {
        "id": post.id,
        "content": post.content,
        "author_name": user.name,
        "attachments": [],
        "created_at": post.created_at.isoformat() if post.created_at else None,
    }


@router.delete("/{church_id}/{post_id}")
def delete_post(
    church_id: int,
    post_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    post = db.query(FeedPost).filter(
        FeedPost.id == post_id, FeedPost.church_id == church_id
    ).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your post")

    # Delete attachment files
    for attachment in post.attachments:
        filepath = Path(".") / attachment.file_url.lstrip("/")
        if filepath.exists():
            filepath.unlink()

    db.delete(post)
    db.commit()
    return {"message": "Post deleted"}


@router.post("/{church_id}/{post_id}/like")
def toggle_like(
    church_id: int,
    post_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    existing = db.query(FeedLike).filter(
        FeedLike.post_id == post_id, FeedLike.user_id == user.id
    ).first()
    if existing:
        db.delete(existing)
        db.commit()
        return {"liked": False}

    like = FeedLike(post_id=post_id, user_id=user.id)
    db.add(like)

    post = db.query(FeedPost).filter(FeedPost.id == post_id).first()
    if post and post.user_id != user.id:
        notif = Notification(
            user_id=post.user_id, church_id=church_id,
            type="feed", title="New like",
            message=f"{user.name} liked your post",
            reference_id=post_id,
        )
        db.add(notif)

    db.commit()
    return {"liked": True}


@router.get("/{church_id}/{post_id}/comments")
def list_comments(
    church_id: int,
    post_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    comments = (
        db.query(FeedComment, User.name)
        .join(User, User.id == FeedComment.user_id)
        .filter(FeedComment.post_id == post_id)
        .order_by(FeedComment.created_at.asc())
        .all()
    )
    return [
        {
            "id": c.id, "post_id": c.post_id, "user_id": c.user_id,
            "author_name": name, "content": c.content,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        for c, name in comments
    ]


@router.post("/{church_id}/{post_id}/comments")
def create_comment(
    church_id: int,
    post_id: int,
    data: FeedCommentCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    comment = FeedComment(post_id=post_id, user_id=user.id, content=data.content)
    db.add(comment)

    post = db.query(FeedPost).filter(FeedPost.id == post_id).first()
    if post and post.user_id != user.id:
        notif = Notification(
            user_id=post.user_id, church_id=church_id,
            type="feed", title="New comment",
            message=f"{user.name} commented on your post",
            reference_id=post_id,
        )
        db.add(notif)

    db.commit()
    db.refresh(comment)
    return {
        "id": comment.id, "content": comment.content,
        "author_name": user.name,
        "created_at": comment.created_at.isoformat() if comment.created_at else None,
    }


@router.get("/{church_id}/{post_id}/attachments")
def list_attachments(
    church_id: int,
    post_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    post = db.query(FeedPost).filter(
        FeedPost.id == post_id, FeedPost.church_id == church_id
    ).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    return [
        {
            "id": a.id,
            "file_url": a.file_url,
            "file_type": a.file_type,
            "file_name": a.file_name,
            "file_size": a.file_size,
            "mime_type": a.mime_type,
        }
        for a in post.attachments
    ]


UPLOAD_DIR = Path("uploads/feed")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@router.post("/{church_id}/{post_id}/attachments")
def upload_attachment(
    church_id: int,
    post_id: int,
    file: UploadFile = File(...),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Upload an attachment (image or video) to a feed post."""
    post = db.query(FeedPost).filter(
        FeedPost.id == post_id, FeedPost.church_id == church_id
    ).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your post")

    content_type = file.content_type or ""
    file_type = get_file_type(content_type)
    if file_type == "other":
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{content_type}'. Allowed: images and videos."
        )

    contents = file.file.read()
    max_size = MAX_VIDEO_SIZE if file_type == "video" else MAX_IMAGE_SIZE
    if len(contents) > max_size:
        raise HTTPException(
            status_code=400,
            detail=f"File too large. Max size: {max_size // (1024*1024)}MB"
        )

    ext = content_type.split("/")[-1]
    if ext == "quicktime":
        ext = "mov"
    secure_name = f"feed_{post_id}_{uuid.uuid4().hex[:16]}.{ext}"
    filepath = UPLOAD_DIR / secure_name

    with open(filepath, "wb") as f:
        f.write(contents)

    file_url = f"/uploads/feed/{secure_name}"
    attachment = FeedAttachment(
        post_id=post_id,
        file_url=file_url,
        file_type=file_type,
        file_name=file.filename or secure_name,
        file_size=len(contents),
        mime_type=content_type,
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)

    return {
        "id": attachment.id,
        "file_url": attachment.file_url,
        "file_type": attachment.file_type,
        "file_name": attachment.file_name,
        "file_size": attachment.file_size,
        "mime_type": attachment.mime_type,
    }
