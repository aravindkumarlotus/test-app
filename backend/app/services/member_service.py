"""Member and Profile service."""

from sqlalchemy.orm import Session

from app.models.member_profile import MemberProfile
from app.models.user import User
from app.models.user_church_role import UserChurchRole
from app.models.role import Role
from app.schemas.schemas import MemberProfileCreate, MemberProfileUpdate, UserUpdate


def get_or_create_profile(user_id: int, church_id: int, db: Session) -> MemberProfile:
    """Get existing profile or create a blank one."""
    profile = (
        db.query(MemberProfile)
        .filter(MemberProfile.user_id == user_id, MemberProfile.church_id == church_id)
        .first()
    )
    if not profile:
        profile = MemberProfile(user_id=user_id, church_id=church_id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def update_profile(
    user_id: int, church_id: int, data: MemberProfileUpdate, db: Session
) -> MemberProfile:
    profile = get_or_create_profile(user_id, church_id, db)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(profile, key, value)
    db.commit()
    db.refresh(profile)
    return profile


def update_user(user_id: int, data: UserUpdate, db: Session) -> User | None:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return None
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return user


def change_member_role(
    user_id: int, church_id: int, new_role_name: str, db: Session
) -> bool:
    """Change a member's role within a church."""
    role = db.query(Role).filter(Role.name == new_role_name).first()
    if not role:
        return False
    ucr = (
        db.query(UserChurchRole)
        .filter(
            UserChurchRole.user_id == user_id,
            UserChurchRole.church_id == church_id,
        )
        .first()
    )
    if not ucr:
        return False
    ucr.role_id = role.id
    db.commit()
    return True


def remove_member_from_church(user_id: int, church_id: int, db: Session) -> bool:
    """Remove a user from a church."""
    ucr = (
        db.query(UserChurchRole)
        .filter(
            UserChurchRole.user_id == user_id,
            UserChurchRole.church_id == church_id,
        )
        .first()
    )
    if not ucr:
        return False
    db.delete(ucr)
    # Also remove profile
    profile = (
        db.query(MemberProfile)
        .filter(MemberProfile.user_id == user_id, MemberProfile.church_id == church_id)
        .first()
    )
    if profile:
        db.delete(profile)
    db.commit()
    return True
