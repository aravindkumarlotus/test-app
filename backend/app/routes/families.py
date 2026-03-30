"""Family routes — CRUD, member assignment."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_role, require_church_membership
from app.models.user import User
from app.models.family import Family, FamilyMember
from app.schemas.schemas import FamilyCreate, FamilyMemberAdd

router = APIRouter(prefix="/api/families", tags=["Families"])


@router.get("/{church_id}")
def list_families(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    base_query = db.query(Family).filter(Family.church_id == church_id)
    total = base_query.count()
    families = (
        base_query
        .options(joinedload(Family.members).joinedload(FamilyMember.user))
        .offset((page - 1) * per_page)
        .limit(per_page)
        .all()
    )

    result = []
    for f in families:
        members = [
            {
                "id": fm.id,
                "user_id": fm.user_id,
                "user_name": fm.user.name if fm.user else None,
                "relationship_type": fm.relationship_type,
            }
            for fm in f.members
        ]
        result.append({
            "id": f.id,
            "name": f.name,
            "church_id": f.church_id,
            "members": members,
        })

    return {"items": result, "total": total, "page": page, "per_page": per_page}


@router.get("/{church_id}/{family_id}")
def get_family(
    church_id: int,
    family_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Get family details with all members."""
    family = (
        db.query(Family)
        .options(joinedload(Family.members).joinedload(FamilyMember.user))
        .filter(Family.id == family_id, Family.church_id == church_id)
        .first()
    )
    if not family:
        raise HTTPException(status_code=404, detail="Family not found")

    members = [
        {
            "id": fm.id,
            "user_id": fm.user_id,
            "user_name": fm.user.name if fm.user else None,
            "family_name": fm.user.family_name if fm.user else None,
            "phone": fm.user.phone if fm.user else None,
            "email": fm.user.email if fm.user else None,
            "relationship_type": fm.relationship_type,
        }
        for fm in family.members
    ]

    return {
        "id": family.id,
        "name": family.name,
        "church_id": family.church_id,
        "created_at": family.created_at.isoformat() if family.created_at else None,
        "members": members,
        "member_count": len(members),
    }


@router.post("/{church_id}")
def create_family(
    church_id: int,
    data: FamilyCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    family = Family(name=data.name, church_id=church_id)
    db.add(family)
    db.commit()
    db.refresh(family)
    return {"id": family.id, "name": family.name, "church_id": family.church_id}


@router.post("/{church_id}/{family_id}/members")
def add_family_member(
    church_id: int,
    family_id: int,
    data: FamilyMemberAdd,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    family = db.query(Family).filter(Family.id == family_id, Family.church_id == church_id).first()
    if not family:
        raise HTTPException(status_code=404, detail="Family not found")

    existing = db.query(FamilyMember).filter(
        FamilyMember.family_id == family_id,
        FamilyMember.user_id == data.user_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="User is already a member of this family")

    fm = FamilyMember(
        family_id=family_id,
        user_id=data.user_id,
        church_id=church_id,
        relationship_type=data.relationship_type,
    )
    db.add(fm)
    db.commit()
    db.refresh(fm)
    return {"id": fm.id, "user_id": fm.user_id, "relationship_type": fm.relationship_type}


@router.delete("/{church_id}/{family_id}/members/{member_id}")
def remove_family_member(
    church_id: int,
    family_id: int,
    member_id: int,
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    fm = db.query(FamilyMember).filter(FamilyMember.id == member_id).first()
    if not fm:
        raise HTTPException(status_code=404, detail="Family member not found")
    db.delete(fm)
    db.commit()
    return {"message": "Member removed from family"}


@router.delete("/{church_id}/{family_id}")
def delete_family(
    church_id: int,
    family_id: int,
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    family = db.query(Family).filter(Family.id == family_id, Family.church_id == church_id).first()
    if not family:
        raise HTTPException(status_code=404, detail="Family not found")
    db.delete(family)
    db.commit()
    return {"message": "Family deleted"}
