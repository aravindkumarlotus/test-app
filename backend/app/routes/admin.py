"""Super Admin routes — platform-wide management."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
from typing import Optional, List

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_superadmin
from app.models.user import User
from app.models.church import Church
from app.models.committee import Committee, CommitteeMember
from app.models.user_church_role import UserChurchRole
from app.models.role import Role
from app.schemas.schemas import ChurchCreate, ChurchUpdate

router = APIRouter(prefix="/api/admin", tags=["Super Admin"])


class PlatformStats(BaseModel):
    total_churches: int
    total_users: int
    total_committees: int


class ChurchWithStats(BaseModel):
    id: int
    name: str
    location: Optional[str] = None
    diocese: Optional[str] = None
    invite_code: str
    member_count: int
    committee_count: int


class CommitteeWithChurch(BaseModel):
    id: int
    church_id: int
    church_name: str
    name: str
    description: Optional[str] = None
    member_count: int


class UserWithChurches(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    is_active: bool
    is_superadmin: bool
    churches: List[dict]
    created_at: Optional[str] = None


class ChurchRoleAssign(BaseModel):
    church_id: int
    role: str


class AssignMemberRoleRequest(BaseModel):
    role: str


@router.get("/stats")
def get_platform_stats(
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    total_churches = db.query(Church).count()
    total_users = db.query(User).filter(User.is_superadmin == False).count()
    total_committees = db.query(Committee).count()
    
    return PlatformStats(
        total_churches=total_churches,
        total_users=total_users,
        total_committees=total_committees,
    )


@router.get("/churches")
def list_all_churches(
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    churches = db.query(Church).order_by(Church.id.desc()).all()
    result = []
    for c in churches:
        member_count = db.query(UserChurchRole).filter(UserChurchRole.church_id == c.id).count()
        committee_count = db.query(Committee).filter(Committee.church_id == c.id).count()
        result.append(ChurchWithStats(
            id=c.id,
            name=c.name,
            location=c.location,
            diocese=c.diocese,
            invite_code=c.invite_code,
            member_count=member_count,
            committee_count=committee_count,
        ))
    return result


@router.post("/churches")
def create_church(
    data: ChurchCreate,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    import uuid
    church = Church(
        name=data.name,
        location=data.location,
        diocese=data.diocese,
        phone=data.phone,
        email=data.email,
        description=data.description,
        invite_code=uuid.uuid4().hex[:8].upper(),
    )
    db.add(church)
    db.commit()
    db.refresh(church)
    
    priest_role = db.query(Role).filter(Role.name == "Priest").first()
    if priest_role:
        ucr = UserChurchRole(user_id=user.id, church_id=church.id, role_id=priest_role.id)
        db.add(ucr)
        db.commit()
    
    return ChurchWithStats(
        id=church.id,
        name=church.name,
        location=church.location,
        diocese=church.diocese,
        invite_code=church.invite_code,
        member_count=1,
        committee_count=0,
    )


@router.put("/churches/{church_id}")
def update_church(
    church_id: int,
    data: ChurchUpdate,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    church = db.query(Church).filter(Church.id == church_id).first()
    if not church:
        raise HTTPException(status_code=404, detail="Church not found")
    
    for key, val in data.model_dump(exclude_unset=True).items():
        if val is not None:
            setattr(church, key, val)
    
    db.commit()
    db.refresh(church)
    
    member_count = db.query(UserChurchRole).filter(UserChurchRole.church_id == church.id).count()
    committee_count = db.query(Committee).filter(Committee.church_id == church.id).count()
    
    return ChurchWithStats(
        id=church.id,
        name=church.name,
        location=church.location,
        diocese=church.diocese,
        invite_code=church.invite_code,
        member_count=member_count,
        committee_count=committee_count,
    )


@router.delete("/churches/{church_id}")
def delete_church(
    church_id: int,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    church = db.query(Church).filter(Church.id == church_id).first()
    if not church:
        raise HTTPException(status_code=404, detail="Church not found")
    
    db.query(CommitteeMember).filter(
        CommitteeMember.committee_id.in_(
            db.query(Committee.id).filter(Committee.church_id == church_id)
        )
    ).delete(synchronize_session=False)
    
    db.query(Committee).filter(Committee.church_id == church_id).delete()
    
    db.query(UserChurchRole).filter(UserChurchRole.church_id == church_id).delete()
    
    db.delete(church)
    db.commit()
    
    return {"message": "Church deleted successfully"}


@router.get("/churches/{church_id}/members")
def get_church_members(
    church_id: int,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    members = (
        db.query(User, UserChurchRole, Role.name)
        .join(UserChurchRole, User.id == UserChurchRole.user_id)
        .join(Role, Role.id == UserChurchRole.role_id)
        .filter(UserChurchRole.church_id == church_id)
        .order_by(User.name)
        .all()
    )
    
    return [
        {
            "id": u.id,
            "user_id": u.id,
            "name": u.name,
            "email": u.email,
            "phone": u.phone,
            "role": role_name,
            "is_active": u.is_active,
        }
        for u, ucr, role_name in members
    ]


@router.get("/committees")
def list_all_committees(
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    committees = (
        db.query(Committee, Church.name)
        .join(Church, Church.id == Committee.church_id)
        .order_by(Committee.church_id, Committee.name)
        .all()
    )
    
    result = []
    for c, church_name in committees:
        member_count = db.query(CommitteeMember).filter(CommitteeMember.committee_id == c.id).count()
        result.append(CommitteeWithChurch(
            id=c.id,
            church_id=c.church_id,
            church_name=church_name,
            name=c.name,
            description=c.description,
            member_count=member_count,
        ))
    return result


@router.get("/users")
def list_all_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str = Query(None),
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    
    if search:
        query = query.filter(
            (User.name.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%"))
        )
    
    total = query.count()
    users = query.offset((page - 1) * per_page).limit(per_page).order_by(User.id.desc()).all()
    
    result = []
    for u in users:
        ucrs = (
            db.query(UserChurchRole, Role.name, Church.name, Church.id)
            .outerjoin(Role, Role.id == UserChurchRole.role_id)
            .outerjoin(Church, Church.id == UserChurchRole.church_id)
            .filter(UserChurchRole.user_id == u.id)
            .all()
        )
        churches = [
            {"church_id": cid, "church_name": cname, "role": rname}
            for _, rname, cname, cid in ucrs if rname
        ]
        result.append(UserWithChurches(
            id=u.id,
            name=u.name,
            email=u.email,
            phone=u.phone,
            is_active=u.is_active,
            is_superadmin=u.is_superadmin,
            churches=churches,
            created_at=u.created_at.isoformat() if u.created_at else None,
        ))
    
    return {"items": result, "total": total, "page": page, "per_page": per_page}


@router.put("/users/{user_id}/role")
def update_user_church_role(
    user_id: int,
    data: ChurchRoleAssign,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    
    role = db.query(Role).filter(Role.name == data.role).first()
    if not role:
        raise HTTPException(status_code=400, detail=f"Role '{data.role}' not found")
    
    existing = db.query(UserChurchRole).filter(
        UserChurchRole.user_id == user_id,
        UserChurchRole.church_id == data.church_id,
    ).first()
    
    if existing:
        existing.role_id = role.id
    else:
        db.add(UserChurchRole(user_id=user_id, church_id=data.church_id, role_id=role.id))
    
    db.commit()
    return {"message": f"Role updated to {data.role}"}


@router.delete("/users/{user_id}/church/{church_id}")
def remove_user_from_church(
    user_id: int,
    church_id: int,
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    ucr = db.query(UserChurchRole).filter(
        UserChurchRole.user_id == user_id,
        UserChurchRole.church_id == church_id,
    ).first()
    
    if not ucr:
        raise HTTPException(status_code=404, detail="Membership not found")
    
    db.query(CommitteeMember).filter(
        CommitteeMember.user_id == user_id,
        CommitteeMember.committee_id.in_(
            db.query(Committee.id).filter(Committee.church_id == church_id)
        )
    ).delete(synchronize_session=False)
    
    db.delete(ucr)
    db.commit()
    
    return {"message": "User removed from church"}


@router.put("/users/{user_id}/active")
def toggle_user_active(
    user_id: int,
    is_active: bool = Query(...),
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    
    target.is_active = is_active
    db.commit()
    
    return {"message": f"User {'activated' if is_active else 'deactivated'}"}


@router.get("/roles")
def list_roles(
    user: User = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    roles = db.query(Role).order_by(Role.id).all()
    return [{"id": r.id, "name": r.name} for r in roles]
