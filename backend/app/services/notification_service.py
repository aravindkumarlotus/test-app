"""Notification service for creating and managing notifications."""

from typing import List, Optional
from datetime import datetime, date

from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.user import User
from app.models.user_church_role import UserChurchRole
from app.models.committee import CommitteeMember
from app.schemas.schemas import NOTIF_ANNOUNCEMENT, NOTIF_BIRTHDAY, NOTIF_DEATH


def create_notification(
    db: Session,
    user_id: int,
    notification_type: str,
    title: str,
    message: Optional[str] = None,
    church_id: Optional[int] = None,
    reference_id: Optional[int] = None,
) -> Notification:
    """Create a single notification."""
    notif = Notification(
        user_id=user_id,
        church_id=church_id,
        type=notification_type,
        title=title,
        message=message,
        reference_id=reference_id,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def create_bulk_notifications(
    db: Session,
    user_ids: List[int],
    notification_type: str,
    title: str,
    message: Optional[str] = None,
    church_id: Optional[int] = None,
    reference_id: Optional[int] = None,
) -> int:
    """Create multiple notifications efficiently using bulk insert.
    
    Returns the count of notifications created.
    """
    if not user_ids:
        return 0

    notifications = [
        Notification(
            user_id=user_id,
            church_id=church_id,
            type=notification_type,
            title=title,
            message=message,
            reference_id=reference_id,
        )
        for user_id in user_ids
    ]
    
    db.bulk_save_objects(notifications)
    db.commit()
    
    return len(notifications)


def notify_church_members(
    db: Session,
    church_id: int,
    notification_type: str,
    title: str,
    message: Optional[str] = None,
    reference_id: Optional[int] = None,
) -> int:
    """Send notification to all members of a church."""
    user_ids = (
        db.query(UserChurchRole.user_id)
        .filter(UserChurchRole.church_id == church_id)
        .all()
    )
    user_ids = [uid[0] for uid in user_ids]
    
    return create_bulk_notifications(
        db, user_ids, notification_type, title, message, church_id, reference_id
    )


def notify_committee_members(
    db: Session,
    committee_id: int,
    notification_type: str,
    title: str,
    message: Optional[str] = None,
    reference_id: Optional[int] = None,
) -> int:
    """Send notification to all members of a committee."""
    user_ids = (
        db.query(CommitteeMember.user_id)
        .filter(CommitteeMember.committee_id == committee_id)
        .all()
    )
    user_ids = [uid[0] for uid in user_ids]
    
    committee = db.query(CommitteeMember).filter(CommitteeMember.committee_id == committee_id).first()
    church_id = committee.church_id if committee else None
    
    return create_bulk_notifications(
        db, user_ids, notification_type, title, message, church_id, reference_id
    )


def notify_all_users(
    db: Session,
    notification_type: str,
    title: str,
    message: Optional[str] = None,
    reference_id: Optional[int] = None,
) -> int:
    """Send notification to all active users (for GLOBAL announcements)."""
    user_ids = (
        db.query(User.id)
        .filter(User.is_active == True)
        .all()
    )
    user_ids = [uid[0] for uid in user_ids]
    
    return create_bulk_notifications(
        db, user_ids, notification_type, title, message, None, reference_id
    )


def create_birthday_notification(
    db: Session,
    user_id: int,
    birthday_person_name: str,
    church_id: int,
) -> Notification:
    """Create a birthday notification."""
    title = f"🎂 Happy Birthday!"
    message = f"Today is {birthday_person_name}'s Birthday!"
    
    return create_notification(
        db=db,
        user_id=user_id,
        notification_type=NOTIF_BIRTHDAY,
        title=title,
        message=message,
        church_id=church_id,
    )


def create_death_notification(
    db: Session,
    church_id: int,
    deceased_name: str,
    deceased_user_id: Optional[int] = None,
) -> int:
    """Create death announcement notifications for all church members.
    
    Returns the count of notifications created.
    """
    title = "🕯️ Rest in Peace"
    message = f"We regret to inform the passing of {deceased_name}"
    
    return notify_church_members(
        db=db,
        church_id=church_id,
        notification_type=NOTIF_DEATH,
        title=title,
        message=message,
        reference_id=deceased_user_id,
    )


def get_user_notifications(
    db: Session,
    user_id: int,
    church_id: Optional[int] = None,
    unread_only: bool = False,
    page: int = 1,
    per_page: int = 20,
) -> tuple[List[Notification], int, int]:
    """Get paginated notifications for a user.
    
    Returns (notifications, total_count, unread_count).
    If church_id is provided, only return church-specific notifications.
    """
    query = db.query(Notification).filter(Notification.user_id == user_id)
    
    if church_id:
        query = query.filter(
            (Notification.church_id == church_id) | (Notification.church_id == None)
        )
    
    if unread_only:
        query = query.filter(Notification.is_read == False)
    
    total = query.count()
    unread = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        .count()
    )
    
    notifications = (
        query
        .order_by(Notification.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
        .all()
    )
    
    return notifications, total, unread


def mark_notification_read(db: Session, notification_id: int, user_id: int) -> bool:
    """Mark a single notification as read. Returns True if successful."""
    notif = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
        .first()
    )
    
    if notif:
        notif.is_read = True
        db.commit()
        return True
    return False


def mark_all_notifications_read(db: Session, user_id: int) -> int:
    """Mark all notifications as read for a user. Returns count updated."""
    result = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        .update({"is_read": True})
    )
    db.commit()
    return result


def get_unread_count(db: Session, user_id: int) -> int:
    """Get count of unread notifications for a user."""
    return (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.is_read == False,
        )
        .count()
    )


def notify_announcement_created(
    db: Session,
    announcement,
) -> int:
    """Send notifications when an announcement is created.
    
    Based on announcement type:
    - GLOBAL: Notify all users
    - CHURCH: Notify all church members
    - COMMITTEE: Notify committee members only
    
    Returns count of notifications created.
    """
    title = f"📢 {announcement.title}"
    message = announcement.content[:200] + "..." if len(announcement.content) > 200 else announcement.content
    
    if announcement.type == "GLOBAL":
        return notify_all_users(
            db=db,
            notification_type=NOTIF_ANNOUNCEMENT,
            title=title,
            message=message,
            reference_id=announcement.id,
        )
    elif announcement.type == "CHURCH":
        return notify_church_members(
            db=db,
            church_id=announcement.church_id,
            notification_type=NOTIF_ANNOUNCEMENT,
            title=title,
            message=message,
            reference_id=announcement.id,
        )
    elif announcement.type == "COMMITTEE":
        return notify_committee_members(
            db=db,
            committee_id=announcement.committee_id,
            notification_type=NOTIF_ANNOUNCEMENT,
            title=title,
            message=message,
            reference_id=announcement.id,
        )
    
    return 0
