"""Announcement service for creating and managing announcements with notification flow."""

from typing import List, Optional
from datetime import datetime

from sqlalchemy.orm import Session, joinedload

from app.models.announcement import Announcement
from app.models.committee import Committee
from app.models.user_church_role import UserChurchRole
from app.models.role import Role
from app.schemas.schemas import AnnouncementCreate, AnnouncementUpdate
from app.services.notification_service import notify_announcement_created


def get_announcement_types_for_user(db: Session, user_id: int, is_superadmin: bool = False) -> List[str]:
    """Get list of announcement types a user can create based on their roles."""
    if is_superadmin:
        return ["GLOBAL", "CHURCH", "COMMITTEE"]
    
    types = []
    
    roles = (
        db.query(Role.name)
        .join(UserChurchRole, UserChurchRole.role_id == Role.id)
        .filter(UserChurchRole.user_id == user_id)
        .all()
    )
    role_names = {r[0] for r in roles}
    
    if "Church Admin" in role_names or "Priest" in role_names or "Priest" in role_names:
        types.extend(["CHURCH", "COMMITTEE"])
    
    if "Committee Member" in role_names:
        types.append("COMMITTEE")
    
    return list(set(types))


def can_create_announcement_type(
    db: Session,
    user_id: int,
    announcement_type: str,
    church_id: Optional[int] = None,
    committee_id: Optional[int] = None,
    is_superadmin: bool = False,
) -> bool:
    """Check if user can create a specific type of announcement."""
    if is_superadmin and announcement_type == "GLOBAL":
        return True
    
    if not church_id:
        return False
    
    if announcement_type == "GLOBAL":
        return False
    
    if announcement_type == "CHURCH":
        roles = (
            db.query(Role.name)
            .join(UserChurchRole, UserChurchRole.role_id == Role.id)
            .filter(
                UserChurchRole.user_id == user_id,
                UserChurchRole.church_id == church_id,
            )
            .all()
        )
        role_names = {r[0] for r in roles}
        return bool(role_names.intersection({"Church Admin", "Priest"}))
    
    if announcement_type == "COMMITTEE":
        if committee_id:
            from app.models.committee import CommitteeMember
            membership = (
                db.query(CommitteeMember)
                .filter(
                    CommitteeMember.user_id == user_id,
                    CommitteeMember.committee_id == committee_id,
                    CommitteeMember.church_id == church_id,
                )
                .first()
            )
            return membership is not None
        
        return False
    
    return False


def create_announcement(
    db: Session,
    user_id: int,
    data: AnnouncementCreate,
    church_id: Optional[int] = None,
    is_superadmin: bool = False,
) -> tuple[Announcement, int]:
    """Create an announcement and send notifications.
    
    Returns tuple of (announcement, notification_count).
    
    - For GLOBAL announcements (superadmin): church_id is None
    - For CHURCH announcements: requires church_id
    - For COMMITTEE announcements: requires church_id and committee_id
    """
    final_church_id = None
    final_committee_id = None
    
    if data.type == "GLOBAL":
        if not is_superadmin:
            raise ValueError("Only Super Admins can create GLOBAL announcements")
    elif data.type == "CHURCH":
        if not church_id:
            raise ValueError("church_id is required for CHURCH announcements")
        final_church_id = church_id
    elif data.type == "COMMITTEE":
        if not church_id or not data.committee_id:
            raise ValueError("church_id and committee_id are required for COMMITTEE announcements")
        final_church_id = church_id
        final_committee_id = data.committee_id
        
        committee = db.query(Committee).filter(Committee.id == final_committee_id).first()
        if not committee or committee.church_id != final_church_id:
            raise ValueError("Invalid committee or committee doesn't belong to the church")
    
    announcement = Announcement(
        user_id=user_id,
        church_id=final_church_id,
        committee_id=final_committee_id,
        title=data.title,
        content=data.content,
        type=data.type,
        priority=data.priority,
        is_pinned=data.is_pinned,
        expiry_date=data.expiry_date,
    )
    
    db.add(announcement)
    db.commit()
    db.refresh(announcement)
    
    notification_count = notify_announcement_created(db, announcement)
    
    return announcement, notification_count


def update_announcement(
    db: Session,
    announcement_id: int,
    data: AnnouncementUpdate,
    user_id: int,
) -> Optional[Announcement]:
    """Update an announcement."""
    announcement = (
        db.query(Announcement)
        .filter(Announcement.id == announcement_id)
        .first()
    )
    
    if not announcement:
        return None
    
    if announcement.user_id != user_id:
        raise PermissionError("You can only edit your own announcements")
    
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(announcement, key, value)
    
    db.commit()
    db.refresh(announcement)
    
    return announcement


def delete_announcement(db: Session, announcement_id: int, user_id: int, is_superadmin: bool = False) -> bool:
    """Delete an announcement. Only owner or superadmin can delete."""
    announcement = (
        db.query(Announcement)
        .filter(Announcement.id == announcement_id)
        .first()
    )
    
    if not announcement:
        return False
    
    if not is_superadmin and announcement.user_id != user_id:
        raise PermissionError("You can only delete your own announcements")
    
    db.delete(announcement)
    db.commit()
    
    return True


def get_announcements_for_user(
    db: Session,
    user_id: int,
    church_id: Optional[int] = None,
    committee_ids: Optional[List[int]] = None,
    is_superadmin: bool = False,
    page: int = 1,
    per_page: int = 20,
) -> tuple[List[Announcement], int]:
    """Get announcements visible to a user based on their permissions.
    
    - Superadmin sees all announcements
    - Others see GLOBAL + their church + their committee announcements
    """
    query = db.query(Announcement).options(joinedload(Announcement.author))
    
    now = datetime.utcnow()
    query = query.filter(
        (Announcement.is_active == True) | (Announcement.is_active == None)
    )
    
    query = query.filter(
        (Announcement.expiry_date == None) | (Announcement.expiry_date > now)
    )
    
    if is_superadmin:
        pass
    else:
        visible_conditions = []
        
        visible_conditions.append(Announcement.type == "GLOBAL")
        
        if church_id:
            visible_conditions.append(
                (Announcement.type == "CHURCH") & (Announcement.church_id == church_id)
            )
        
        if committee_ids:
            visible_conditions.append(
                (Announcement.type == "COMMITTEE") & (Announcement.committee_id.in_(committee_ids))
            )
        
        query = query.filter(
            Announcement.type.in_(["GLOBAL"]) |
            (
                (Announcement.type == "CHURCH") & (Announcement.church_id == church_id)
            ) |
            (
                (Announcement.type == "COMMITTEE") & 
                (Announcement.committee_id.in_(committee_ids)) if committee_ids else False
            )
        )
    
    total = query.count()
    
    announcements = (
        query
        .order_by(Announcement.is_pinned.desc(), Announcement.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
        .all()
    )
    
    return announcements, total


def get_user_committee_ids(db: Session, user_id: int, church_id: int) -> List[int]:
    """Get list of committee IDs a user belongs to in a specific church."""
    from app.models.committee import CommitteeMember
    
    committee_ids = (
        db.query(CommitteeMember.committee_id)
        .filter(
            CommitteeMember.user_id == user_id,
            CommitteeMember.church_id == church_id,
        )
        .all()
    )
    
    return [c[0] for c in committee_ids]
