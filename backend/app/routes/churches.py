"""Church routes — CRUD, members, invite code."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_role, require_superadmin, require_church_membership, is_member_of_church, get_user_role_in_church
from app.models.user import User
from app.schemas.schemas import ChurchCreate, ChurchUpdate, AssignAdminRequest
from app.services.church_service import (
    create_church, get_church, get_church_by_invite_code,
    update_church, get_user_churches, get_church_members, get_church_report,
)
from app.models.family import Family
from app.services.member_service import change_member_role, remove_member_from_church

router = APIRouter(prefix="/api/churches", tags=["Churches"])


@router.post("/")
def create(
    data: ChurchCreate,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    """Create a new church. Only Super Admin can create churches. Creator becomes Priest."""
    church = create_church(data, user.id, db)
    return {
        "id": church.id,
        "name": church.name,
        "location": church.location,
        "diocese": church.diocese,
        "invite_code": church.invite_code,
        "role": "Priest",
    }


@router.get("/")
def list_my_churches(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_user_churches(user.id, db)


@router.get("/lookup")
def lookup_by_invite(
    code: str = Query(...),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    church = get_church_by_invite_code(code, db)
    if not church:
        raise HTTPException(status_code=404, detail="Church not found")
    return {"id": church.id, "name": church.name, "location": church.location}


@router.get("/platform")
def list_all_churches(
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    from app.models.church import Church
    churches = db.query(Church).order_by(Church.id.desc()).all()
    return churches


@router.get("/{church_id}")
def get_one(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    church = get_church(church_id, db)
    if not church:
        raise HTTPException(status_code=404, detail="Church not found")
    return church


@router.put("/{church_id}")
def update(
    church_id: int,
    data: ChurchUpdate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    caller_role = get_user_role_in_church(user.id, church_id, db)
    if not caller_role or caller_role not in ["Super Admin", "Church Admin", "Priest"]:
        raise HTTPException(status_code=403, detail="Only admins can update church details")
    church = update_church(church_id, data, db)
    if not church:
        raise HTTPException(status_code=404, detail="Church not found")
    return church


@router.post("/{church_id}/assign-admin")
def assign_admin(
    church_id: int,
    data: AssignAdminRequest,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    target_user = db.query(User).filter(User.email == data.email).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User with that email not found")
        
    from app.models.role import Role
    from app.models.user_church_role import UserChurchRole
    
    admin_role = db.query(Role).filter(Role.name == "Church Admin").first()
    if not admin_role:
        raise HTTPException(status_code=500, detail="Church Admin role missing")
        
    existing = db.query(UserChurchRole).filter(
        UserChurchRole.user_id == target_user.id,
        UserChurchRole.church_id == church_id
    ).first()
    
    if existing:
        existing.role_id = admin_role.id
    else:
        db.add(UserChurchRole(user_id=target_user.id, church_id=church_id, role_id=admin_role.id))
        
    db.commit()
    return {"message": "Admin assigned successfully"}


@router.get("/{church_id}/members")
def list_members(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str = Query(None, description="Search by name, email, or family name"),
    family_name: str = Query(None, description="Filter by family name"),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    return get_church_members(church_id, db, page, per_page, search, family_name)


@router.put("/{church_id}/members/{member_id}/role")
def update_member_role(
    church_id: int,
    member_id: int,
    role_name: str = Query(...),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    if not is_member_of_church(user.id, church_id, db):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    caller_role = get_user_role_in_church(user.id, church_id, db)
    if not caller_role or caller_role not in ["Super Admin", "Church Admin", "Priest"]:
        raise HTTPException(status_code=403, detail="Only admins can update member roles")
        
    if role_name in ["Church Admin", "Priest"] and not getattr(user, "is_superadmin", False):
        raise HTTPException(status_code=403, detail="Only Super Admins can assign Priest or Church Admin roles")
    
    if not change_member_role(member_id, church_id, role_name, db):
        raise HTTPException(status_code=400, detail="Failed to update role")
    return {"message": "Role updated"}


@router.delete("/{church_id}/members/{member_id}")
def remove_member(
    church_id: int,
    member_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    caller_role = get_user_role_in_church(user.id, church_id, db)
    if not caller_role or caller_role not in ["Super Admin", "Church Admin", "Priest"]:
        raise HTTPException(status_code=403, detail="Only admins can remove members")
    if not remove_member_from_church(member_id, church_id, db):
        raise HTTPException(status_code=400, detail="Failed to remove member")
    return {"message": "Member removed"}


@router.get("/{church_id}/report")
def church_report(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    return get_church_report(church_id, db)


@router.get("/{church_id}/families")
def list_church_families(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Return all families in a church for directory filtering."""
    families = db.query(Family).filter(Family.church_id == church_id).order_by(Family.name).all()
    return [{"id": f.id, "name": f.name, "member_count": len(f.members)} for f in families]
