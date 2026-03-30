"""Automated notification services for birthdays and death announcements."""

from datetime import date
from typing import List

from sqlalchemy.orm import Session

from app.models.member_profile import MemberProfile
from app.models.user import User
from app.models.user_church_role import UserChurchRole
from app.services.notification_service import (
    create_birthday_notification,
    create_death_notification,
)


def send_birthday_notifications(db: Session) -> dict:
    """Send birthday notifications to church members.
    
    Checks all member profiles where date_of_birth matches today's date
    and sends notifications to all members of the same church.
    
    Returns a summary of notifications sent.
    """
    today = date.today()
    
    birthday_profiles = (
        db.query(MemberProfile)
        .filter(MemberProfile.date_of_birth != None)
        .all()
    )
    
    today_birthdays = [
        p for p in birthday_profiles
        if p.date_of_birth and 
        p.date_of_birth.month == today.month and 
        p.date_of_birth.day == today.day
    ]
    
    results = []
    
    for profile in today_birthdays:
        user = db.query(User).filter(User.id == profile.user_id).first()
        if not user or not user.is_active:
            continue
        
        user_ids = (
            db.query(UserChurchRole.user_id)
            .filter(UserChurchRole.church_id == profile.church_id)
            .all()
        )
        user_ids = [uid[0] for uid in user_ids]
        
        notification_count = 0
        for uid in user_ids:
            if uid != profile.user_id:
                try:
                    create_birthday_notification(
                        db=db,
                        user_id=uid,
                        birthday_person_name=user.name,
                        church_id=profile.church_id,
                    )
                    notification_count += 1
                except Exception:
                    pass
        
        results.append({
            "user_id": profile.user_id,
            "user_name": user.name,
            "church_id": profile.church_id,
            "notifications_sent": notification_count,
        })
    
    db.commit()
    
    return {
        "birthdays_found": len(today_birthdays),
        "details": results,
    }


def handle_member_death(
    db: Session,
    profile: MemberProfile,
    user: User,
) -> int:
    """Handle death of a member.
    
    When a member is marked as deceased, this function:
    1. Updates the profile with death information
    2. Sends death notifications to all church members
    
    Returns the count of notifications sent.
    """
    profile.is_deceased = True
    if profile.death_date is None:
        profile.death_date = date.today()
    
    db.commit()
    
    notification_count = create_death_notification(
        db=db,
        church_id=profile.church_id,
        deceased_name=user.name,
        deceased_user_id=user.id,
    )
    
    return notification_count


def mark_member_as_deceased(
    db: Session,
    profile_id: int,
) -> dict:
    """Mark a member as deceased and send notifications.
    
    This is typically called when an admin marks a member as deceased.
    """
    profile = (
        db.query(MemberProfile)
        .filter(MemberProfile.id == profile_id)
        .first()
    )
    
    if not profile:
        raise ValueError("Profile not found")
    
    user = db.query(User).filter(User.id == profile.user_id).first()
    if not user:
        raise ValueError("User not found")
    
    notification_count = handle_member_death(db, profile, user)
    
    return {
        "profile_id": profile_id,
        "user_id": user.id,
        "user_name": user.name,
        "is_deceased": profile.is_deceased,
        "death_date": profile.death_date,
        "notifications_sent": notification_count,
    }
