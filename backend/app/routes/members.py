"""Member profile routes."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_church_membership
from app.models.user import User
from app.models.family import FamilyMember
from app.models.church import Church
from app.schemas.schemas import MemberProfileUpdate
from app.services.member_service import get_or_create_profile, update_profile

router = APIRouter(prefix="/api/members", tags=["Members"])


def is_profile_complete(profile, user) -> bool:
    """Check if user profile is complete for the registration flow."""
    if not user.name or not user.name.strip():
        return False
    if not profile.date_of_birth:
        return False
    if not profile.marital_status:
        return False
    if profile.marital_status == "married" and not profile.anniversary_date:
        return False
    if not profile.occupation or not profile.occupation.strip():
        return False
    return True


@router.get("/{church_id}/profile/completion")
def check_profile_completion(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Check if user's profile is complete for the registration flow."""
    profile = get_or_create_profile(user.id, church_id, db)
    complete = is_profile_complete(profile, user)
    
    missing_fields = []
    if not user.name or not user.name.strip():
        missing_fields.append("name")
    if not profile.date_of_birth:
        missing_fields.append("date_of_birth")
    if not profile.marital_status:
        missing_fields.append("marital_status")
    if profile.marital_status == "married" and not profile.anniversary_date:
        missing_fields.append("anniversary_date")
    if not profile.occupation or not profile.occupation.strip():
        missing_fields.append("occupation")
    
    return {
        "is_complete": complete,
        "missing_fields": missing_fields,
        "church_id": church_id,
    }


@router.get("/{church_id}/profile")
def get_my_profile(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    profile = get_or_create_profile(user.id, church_id, db)
    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "church_id": profile.church_id,
        "address": profile.address,
        "occupation": profile.occupation,
        "date_of_birth": str(profile.date_of_birth) if profile.date_of_birth else None,
        "marital_status": profile.marital_status,
        "anniversary_date": str(profile.anniversary_date) if profile.anniversary_date else None,
        "notes": profile.notes,
    }


@router.put("/{church_id}/profile")
def update_my_profile(
    church_id: int,
    data: MemberProfileUpdate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    profile = update_profile(user.id, church_id, data, db)
    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "church_id": profile.church_id,
        "address": profile.address,
        "occupation": profile.occupation,
        "date_of_birth": str(profile.date_of_birth) if profile.date_of_birth else None,
        "marital_status": profile.marital_status,
        "anniversary_date": str(profile.anniversary_date) if profile.anniversary_date else None,
        "notes": profile.notes,
    }


@router.get("/{church_id}/profile/{target_user_id}")
def get_member_profile(
    church_id: int,
    target_user_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Get a member's public profile with family information."""
    profile = get_or_create_profile(target_user_id, church_id, db)
    user_obj = db.query(User).filter(User.id == target_user_id).first()
    church = db.query(Church).filter(Church.id == church_id).first()
    
    if not user_obj:
        raise HTTPException(status_code=404, detail="User not found")
    
    family_members = (
        db.query(FamilyMember)
        .filter(FamilyMember.user_id == target_user_id, FamilyMember.church_id == church_id)
        .first()
    )
    
    family_data = None
    family_other_members = []
    
    if family_members:
        family = family_members.family
        if family:
            family_data = {
                "id": family.id,
                "name": family.name,
            }
            
            other_members = (
                db.query(FamilyMember, User)
                .join(User, FamilyMember.user_id == User.id)
                .filter(
                    FamilyMember.family_id == family.id,
                    FamilyMember.church_id == church_id,
                    FamilyMember.user_id != target_user_id
                )
                .all()
            )
            
            family_other_members = [
                {
                    "user_id": fm.user_id,
                    "name": u.name,
                    "relationship": fm.relationship_type,
                }
                for fm, u in other_members
            ]
    
    return {
        "id": profile.id,
        "user_id": profile.user_id,
        "church_id": profile.church_id,
        "church_name": church.name if church else None,
        "name": user_obj.name if user_obj else None,
        "family_name": user_obj.family_name if user_obj else None,
        "email": user_obj.email if user_obj else None,
        "phone": user_obj.phone if user_obj else None,
        "avatar_url": user_obj.avatar_url if user_obj else None,
        "address": profile.address,
        "occupation": profile.occupation,
        "date_of_birth": str(profile.date_of_birth) if profile.date_of_birth else None,
        "marital_status": profile.marital_status,
        "anniversary_date": str(profile.anniversary_date) if profile.anniversary_date else None,
        "notes": profile.notes,
        "family": family_data,
        "family_other_members": family_other_members,
    }
