"""Church service — CRUD, member management, reports."""

from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.church import Church
from app.models.user import User
from app.models.role import Role
from app.models.user_church_role import UserChurchRole
from app.models.member_profile import MemberProfile
from app.models.family import Family, FamilyMember
from app.models.event import Event
from app.models.committee import Committee
from app.models.feed import FeedPost
from app.models.prayer import PrayerRequest
from app.schemas.schemas import ChurchCreate, ChurchUpdate


def create_church(data: ChurchCreate, user_id: int, db: Session) -> Church:
    """Create a new church and assign creator as Priest."""
    church = Church(**data.model_dump())
    db.add(church)
    db.flush()

    priest_role = db.query(Role).filter(Role.name == "Priest").first()
    if priest_role:
        ucr = UserChurchRole(
            user_id=user_id,
            church_id=church.id,
            role_id=priest_role.id,
        )
        db.add(ucr)

    db.commit()
    db.refresh(church)
    return church


def get_church(church_id: int, db: Session) -> Church | None:
    return db.query(Church).filter(Church.id == church_id).first()


def get_church_by_invite_code(code: str, db: Session) -> Church | None:
    return db.query(Church).filter(Church.invite_code == code.upper()).first()


def update_church(church_id: int, data: ChurchUpdate, db: Session) -> Church | None:
    church = db.query(Church).filter(Church.id == church_id).first()
    if not church:
        return None
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(church, key, value)
    db.commit()
    db.refresh(church)
    return church


def get_user_churches(user_id: int, db: Session) -> list:
    """Return all churches the user belongs to with roles."""
    results = (
        db.query(Church, Role.name)
        .join(UserChurchRole, UserChurchRole.church_id == Church.id)
        .join(Role, Role.id == UserChurchRole.role_id)
        .filter(UserChurchRole.user_id == user_id)
        .all()
    )
    out = []
    for church, role_name in results:
        member_count = (
            db.query(func.count(UserChurchRole.id))
            .filter(UserChurchRole.church_id == church.id)
            .scalar()
        )
        out.append({
            "id": church.id,
            "name": church.name,
            "location": church.location,
            "diocese": church.diocese,
            "phone": church.phone,
            "email": church.email,
            "description": church.description,
            "invite_code": church.invite_code,
            "member_count": member_count,
            "role": role_name,
        })
    return out


def get_church_members(
    church_id: int,
    db: Session,
    page: int = 1,
    per_page: int = 20,
    search: str = None,
    family_name: str = None,
) -> dict:
    """Return paginated list of church members with profiles, roles, and family info."""
    query = (
        db.query(User, Role.name, MemberProfile, Family.name.label("family_name"), Family.id.label("family_id"))
        .join(UserChurchRole, UserChurchRole.user_id == User.id)
        .join(Role, Role.id == UserChurchRole.role_id)
        .outerjoin(
            MemberProfile,
            (MemberProfile.user_id == User.id) & (MemberProfile.church_id == church_id),
        )
        .outerjoin(FamilyMember, FamilyMember.user_id == User.id)
        .outerjoin(Family, (Family.id == FamilyMember.family_id) & (Family.church_id == church_id))
        .filter(UserChurchRole.church_id == church_id, User.is_active == True)  # noqa: E712
    )
    
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (User.name.ilike(search_filter)) |
            (User.email.ilike(search_filter)) |
            (User.family_name.ilike(search_filter))
        )
    
    if family_name:
        query = query.filter(Family.name.ilike(f"%{family_name}%"))
    
    query = query.group_by(User.id, Role.name, MemberProfile.id, Family.name, Family.id)
    
    total = query.count()
    results = query.offset((page - 1) * per_page).limit(per_page).all()

    members = []
    for user, role_name, profile, family_name_val, family_id in results:
        members.append({
            "id": user.id,
            "name": user.name,
            "family_name": family_name_val,
            "family_id": family_id,
            "email": user.email,
            "phone": user.phone,
            "role": role_name,
            "profile": {
                "id": profile.id,
                "user_id": profile.user_id,
                "church_id": profile.church_id,
                "address": profile.address,
                "occupation": profile.occupation,
                "date_of_birth": str(profile.date_of_birth) if profile.date_of_birth else None,
                "marital_status": profile.marital_status,
                "anniversary_date": str(profile.anniversary_date) if profile.anniversary_date else None,
                "notes": profile.notes,
            } if profile else None,
        })

    return {"items": members, "total": total, "page": page, "per_page": per_page}


def get_church_report(church_id: int, db: Session) -> dict:
    """Return stats for a church dashboard."""
    return {
        "total_members": db.query(func.count(UserChurchRole.id)).filter(UserChurchRole.church_id == church_id).scalar() or 0,
        "total_families": db.query(func.count(Family.id)).filter(Family.church_id == church_id).scalar() or 0,
        "total_events": db.query(func.count(Event.id)).filter(Event.church_id == church_id).scalar() or 0,
        "total_committees": db.query(func.count(Committee.id)).filter(Committee.church_id == church_id).scalar() or 0,
        "total_posts": db.query(func.count(FeedPost.id)).filter(FeedPost.church_id == church_id).scalar() or 0,
        "total_prayers": db.query(func.count(PrayerRequest.id)).filter(PrayerRequest.church_id == church_id).scalar() or 0,
    }
