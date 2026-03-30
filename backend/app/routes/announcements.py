"""Announcement routes with RBAC support."""

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_superadmin, require_church_membership
from app.models.user import User
from app.models.committee import Committee
from app.models.announcement import Announcement
from app.schemas.schemas import AnnouncementCreate, AnnouncementUpdate, AnnouncementOut
from app.services.announcement_service import (
    create_announcement,
    update_announcement,
    delete_announcement,
    get_announcements_for_user,
    get_user_committee_ids,
    get_announcement_types_for_user,
)
from app.services.notification_service import get_unread_count

router = APIRouter(prefix="/api/announcements", tags=["Announcements"])


@router.get("/types")
def list_announcement_types(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get list of announcement types the current user can create."""
    types = get_announcement_types_for_user(
        db=db,
        user_id=user.id,
        is_superadmin=getattr(user, "is_superadmin", False),
    )
    return {"types": types}


@router.get("/")
def list_announcements(
    request: Request,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List announcements visible to the user based on their role and church membership."""
    church_id = request.query_params.get("church_id")
    if church_id:
        try:
            church_id = int(church_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid church_id")
    
    committee_ids = []
    if church_id:
        committee_ids = get_user_committee_ids(db, user.id, church_id)
    
    announcements, total = get_announcements_for_user(
        db=db,
        user_id=user.id,
        church_id=church_id,
        committee_ids=committee_ids if committee_ids else None,
        is_superadmin=getattr(user, "is_superadmin", False),
        page=page,
        per_page=per_page,
    )
    
    return {
        "items": [
            {
                "id": a.id,
                "church_id": a.church_id,
                "committee_id": a.committee_id,
                "committee_name": a.committee.name if a.committee else None,
                "user_id": a.user_id,
                "author_name": a.author.name if a.author else None,
                "title": a.title,
                "content": a.content,
                "type": a.type,
                "priority": a.priority,
                "is_pinned": a.is_pinned,
                "expiry_date": a.expiry_date.isoformat() if a.expiry_date else None,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in announcements
        ],
        "total": total,
        "page": page,
        "per_page": per_page,
    }


@router.get("/committees")
def list_committees_for_announcements(
    church_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List committees the user can create announcements for."""
    from app.models.committee import CommitteeMember
    
    committees = (
        db.query(Committee)
        .join(CommitteeMember, CommitteeMember.committee_id == Committee.id)
        .filter(
            Committee.church_id == church_id,
            CommitteeMember.user_id == user.id,
        )
        .all()
    )
    
    return {
        "items": [{"id": c.id, "name": c.name} for c in committees]
    }


@router.post("/")
def create_new_announcement(
    data: AnnouncementCreate,
    church_id: int = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new announcement. Type is determined by user role and parameters."""
    is_superadmin = getattr(user, "is_superadmin", False)
    
    if data.type == "GLOBAL" and not is_superadmin:
        raise HTTPException(
            status_code=403,
            detail="Only Super Admins can create GLOBAL announcements"
        )
    
    if data.type == "CHURCH" and not church_id:
        raise HTTPException(
            status_code=400,
            detail="church_id is required for CHURCH announcements"
        )
    
    if data.type == "COMMITTEE":
        if not church_id or not data.committee_id:
            raise HTTPException(
                status_code=400,
                detail="church_id and committee_id are required for COMMITTEE announcements"
            )
        
        committee = (
            db.query(Committee)
            .filter(Committee.id == data.committee_id, Committee.church_id == church_id)
            .first()
        )
        if not committee:
            raise HTTPException(status_code=404, detail="Committee not found")
        
        from app.models.committee import CommitteeMember
        membership = (
            db.query(CommitteeMember)
            .filter(
                CommitteeMember.user_id == user.id,
                CommitteeMember.committee_id == data.committee_id,
            )
            .first()
        )
        if not membership and not is_superadmin:
            raise HTTPException(
                status_code=403,
                detail="You must be a member of the committee to post announcements"
            )
    
    if data.type == "CHURCH" and church_id:
        if not is_superadmin:
            from app.core.permissions import is_member_of_church
            if not is_member_of_church(user.id, church_id, db):
                raise HTTPException(
                    status_code=403,
                    detail="You are not a member of this church"
                )
    
    try:
        announcement, notification_count = create_announcement(
            db=db,
            user_id=user.id,
            data=data,
            church_id=church_id,
            is_superadmin=is_superadmin,
        )
        return {
            "id": announcement.id,
            "title": announcement.title,
            "type": announcement.type,
            "notification_count": notification_count,
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.put("/{announcement_id}")
def update_existing_announcement(
    announcement_id: int,
    data: AnnouncementUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update an existing announcement. Only the creator can update."""
    is_superadmin = getattr(user, "is_superadmin", False)
    
    try:
        announcement = update_announcement(
            db=db,
            announcement_id=announcement_id,
            data=data,
            user_id=user.id,
        )
        if not announcement:
            raise HTTPException(status_code=404, detail="Announcement not found")
        return {"id": announcement.id, "title": announcement.title}
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.delete("/{announcement_id}")
def delete_existing_announcement(
    announcement_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete an announcement. Creator or Super Admin can delete."""
    is_superadmin = getattr(user, "is_superadmin", False)
    
    success = delete_announcement(
        db=db,
        announcement_id=announcement_id,
        user_id=user.id,
        is_superadmin=is_superadmin,
    )
    if not success:
        raise HTTPException(status_code=404, detail="Announcement not found")
    return {"message": "Announcement deleted"}


@router.get("/latest")
def get_latest_announcements(
    church_id: int = Query(None),
    limit: int = Query(5, ge=1, le=20),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get the latest announcements for dashboard display."""
    committee_ids = []
    if church_id:
        committee_ids = get_user_committee_ids(db, user.id, church_id)
    
    announcements, _ = get_announcements_for_user(
        db=db,
        user_id=user.id,
        church_id=church_id,
        committee_ids=committee_ids if committee_ids else None,
        is_superadmin=getattr(user, "is_superadmin", False),
        page=1,
        per_page=limit,
    )
    
    return {
        "items": [
            {
                "id": a.id,
                "title": a.title,
                "content": a.content[:200] + "..." if len(a.content) > 200 else a.content,
                "type": a.type,
                "priority": a.priority,
                "is_pinned": a.is_pinned,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in announcements
        ]
    }
