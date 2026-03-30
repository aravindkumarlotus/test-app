"""Prayer request routes."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_church_membership
from app.models.user import User
from app.models.prayer import PrayerRequest, PrayerComment
from app.schemas.schemas import PrayerCreate, PrayerCommentCreate

router = APIRouter(prefix="/api/prayers", tags=["Prayers"])


@router.get("/{church_id}")
def list_prayers(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=50),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    query = (
        db.query(PrayerRequest)
        .filter(PrayerRequest.church_id == church_id)
        .order_by(PrayerRequest.created_at.desc())
    )
    total = query.count()
    prayers = query.offset((page - 1) * per_page).limit(per_page).all()

    result = []
    for p in prayers:
        result.append({
            "id": p.id, "church_id": p.church_id, "user_id": p.user_id,
            "author_name": p.author.name if p.author else None,
            "title": p.title, "content": p.content,
            "is_answered": p.is_answered,
            "comment_count": len(p.comments),
            "created_at": p.created_at.isoformat() if p.created_at else None,
        })
    return {"items": result, "total": total, "page": page, "per_page": per_page}


@router.post("/{church_id}")
def create_prayer(
    church_id: int,
    data: PrayerCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    prayer = PrayerRequest(
        church_id=church_id, user_id=user.id,
        title=data.title, content=data.content,
    )
    db.add(prayer)
    db.commit()
    db.refresh(prayer)
    return {"id": prayer.id, "title": prayer.title}


@router.delete("/{church_id}/{prayer_id}")
def delete_prayer(
    church_id: int,
    prayer_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    prayer = db.query(PrayerRequest).filter(
        PrayerRequest.id == prayer_id, PrayerRequest.church_id == church_id
    ).first()
    if not prayer:
        raise HTTPException(status_code=404, detail="Prayer not found")
    if prayer.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your prayer request")
    db.delete(prayer)
    db.commit()
    return {"message": "Prayer request deleted"}


@router.get("/{church_id}/{prayer_id}/comments")
def list_comments(
    church_id: int,
    prayer_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    comments = (
        db.query(PrayerComment, User.name)
        .join(User, User.id == PrayerComment.user_id)
        .filter(PrayerComment.prayer_id == prayer_id)
        .order_by(PrayerComment.created_at.asc())
        .all()
    )
    return [
        {
            "id": c.id, "prayer_id": c.prayer_id, "user_id": c.user_id,
            "author_name": name, "content": c.content,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        for c, name in comments
    ]


@router.post("/{church_id}/{prayer_id}/comments")
def create_comment(
    church_id: int,
    prayer_id: int,
    data: PrayerCommentCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    comment = PrayerComment(prayer_id=prayer_id, user_id=user.id, content=data.content)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return {"id": comment.id, "content": comment.content, "author_name": user.name}
