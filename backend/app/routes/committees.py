"""Committee routes — CRUD, member management."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_role, require_church_membership
from app.models.user import User
from app.models.committee import Committee, CommitteeMember
from app.schemas.schemas import CommitteeCreate, CommitteeUpdate, CommitteeMemberAdd

router = APIRouter(prefix="/api/committees", tags=["Committees"])


@router.get("/{church_id}")
def list_committees(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    committees = db.query(Committee).filter(Committee.church_id == church_id).all()
    committee_ids = [c.id for c in committees]

    member_counts = dict(
        db.query(CommitteeMember.committee_id, func.count(CommitteeMember.id))
        .filter(CommitteeMember.committee_id.in_(committee_ids))
        .group_by(CommitteeMember.committee_id)
        .all()
    ) if committee_ids else {}

    return [
        {
            "id": c.id, "church_id": c.church_id, "name": c.name,
            "description": c.description, "member_count": member_counts.get(c.id, 0),
        }
        for c in committees
    ]


@router.post("/{church_id}")
def create_committee(
    church_id: int,
    data: CommitteeCreate,
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    """Create a committee. Only Church Admin, Priest can create committees."""
    from app.core.permissions import is_member_of_church
    if not is_member_of_church(user.id, church_id, db):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    committee = Committee(church_id=church_id, **data.model_dump())
    db.add(committee)
    db.commit()
    db.refresh(committee)
    return {"id": committee.id, "name": committee.name}


@router.put("/{church_id}/{committee_id}")
def update_committee(
    church_id: int,
    committee_id: int,
    data: CommitteeUpdate,
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    from app.core.permissions import is_member_of_church
    if not is_member_of_church(user.id, church_id, db):
        raise HTTPException(status_code=403, detail="You are not a member of this church")

    committee = db.query(Committee).filter(
        Committee.id == committee_id, Committee.church_id == church_id
    ).first()
    if not committee:
        raise HTTPException(status_code=404, detail="Committee not found")
    for key, val in data.model_dump(exclude_unset=True).items():
        setattr(committee, key, val)
    db.commit()
    db.refresh(committee)
    return {"id": committee.id, "name": committee.name}


@router.delete("/{church_id}/{committee_id}")
def delete_committee(
    church_id: int,
    committee_id: int,
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    from app.core.permissions import is_member_of_church
    if not is_member_of_church(user.id, church_id, db):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    committee = db.query(Committee).filter(
        Committee.id == committee_id, Committee.church_id == church_id
    ).first()
    if not committee:
        raise HTTPException(status_code=404, detail="Committee not found")
    db.delete(committee)
    db.commit()
    return {"message": "Committee deleted"}


@router.get("/{church_id}/{committee_id}/members")
def list_committee_members(
    church_id: int,
    committee_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    committee = db.query(Committee).filter(
        Committee.id == committee_id, Committee.church_id == church_id
    ).first()
    if not committee:
        raise HTTPException(status_code=404, detail="Committee not found")

    members = (
        db.query(CommitteeMember, User.name, User.email)
        .join(User, User.id == CommitteeMember.user_id)
        .filter(CommitteeMember.committee_id == committee_id)
        .all()
    )
    return [
        {"id": m.id, "user_id": m.user_id, "user_name": name, "user_email": email,
         "role_in_committee": m.role_in_committee, "joined_at": m.joined_at.isoformat() if m.joined_at else None}
        for m, name, email in members
    ]


@router.post("/{church_id}/{committee_id}/members")
def add_committee_member(
    church_id: int,
    committee_id: int,
    data: CommitteeMemberAdd,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Add a member to committee. Any committee member or church admin can add."""
    committee = db.query(Committee).filter(
        Committee.id == committee_id, Committee.church_id == church_id
    ).first()
    if not committee:
        raise HTTPException(status_code=404, detail="Committee not found")

    # Check if already a member
    existing = db.query(CommitteeMember).filter(
        CommitteeMember.committee_id == committee_id,
        CommitteeMember.user_id == data.user_id,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="User is already a member of this committee")

    # Check if user is a church member
    from app.models.user_church_role import UserChurchRole
    is_church_member = db.query(UserChurchRole).filter(
        UserChurchRole.user_id == data.user_id,
        UserChurchRole.church_id == church_id,
    ).first()
    if not is_church_member:
        raise HTTPException(status_code=400, detail="User is not a member of this church")

    cm = CommitteeMember(
        committee_id=committee_id,
        user_id=data.user_id,
        role_in_committee=data.role_in_committee or "member",
    )
    db.add(cm)
    db.commit()
    db.refresh(cm)
    return {"id": cm.id, "user_id": cm.user_id, "role_in_committee": cm.role_in_committee}


@router.put("/{church_id}/{committee_id}/members/{cm_id}")
def update_committee_member_role(
    church_id: int,
    committee_id: int,
    cm_id: int,
    role: str = Query(...),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Update a member's role in the committee."""
    cm = db.query(CommitteeMember).filter(CommitteeMember.id == cm_id).first()
    if not cm:
        raise HTTPException(status_code=404, detail="Committee member not found")

    cm.role_in_committee = role
    db.commit()
    return {"id": cm.id, "role_in_committee": cm.role_in_committee}


@router.delete("/{church_id}/{committee_id}/members/{cm_id}")
def remove_committee_member(
    church_id: int,
    committee_id: int,
    cm_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Remove a member from committee. Self-removal or admin action."""
    cm = db.query(CommitteeMember).filter(CommitteeMember.id == cm_id).first()
    if not cm:
        raise HTTPException(status_code=404, detail="Committee member not found")

    # Only allow self-removal or admin action
    if cm.user_id != user.id:
        # Check if current user has permission
        from app.models.user_church_role import UserChurchRole
        from app.models.role import Role
        user_roles = (
            db.query(Role.name)
            .join(UserChurchRole, UserChurchRole.role_id == Role.id)
            .filter(UserChurchRole.user_id == user.id, UserChurchRole.church_id == church_id)
            .all()
        )
        if not set(r[0] for r in user_roles).intersection({"Super Admin", "Church Admin", "Priest"}):
            raise HTTPException(status_code=403, detail="Not authorized to remove this member")

    db.delete(cm)
    db.commit()
    return {"message": "Member removed from committee"}


@router.post("/{church_id}/{committee_id}/join")
def join_committee(
    church_id: int,
    committee_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Join a committee (self-request)."""
    committee = db.query(Committee).filter(
        Committee.id == committee_id, Committee.church_id == church_id
    ).first()
    if not committee:
        raise HTTPException(status_code=404, detail="Committee not found")

    existing = db.query(CommitteeMember).filter(
        CommitteeMember.committee_id == committee_id,
        CommitteeMember.user_id == user.id,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already a member of this committee")

    cm = CommitteeMember(
        committee_id=committee_id,
        user_id=user.id,
        role_in_committee="member",
    )
    db.add(cm)
    db.commit()
    db.refresh(cm)
    return {"id": cm.id, "role_in_committee": cm.role_in_committee}


@router.get("/{church_id}/{committee_id}/my-membership")
def get_my_membership(
    church_id: int,
    committee_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Check if current user is a member of this committee."""
    cm = db.query(CommitteeMember).filter(
        CommitteeMember.committee_id == committee_id,
        CommitteeMember.user_id == user.id,
    ).first()
    if cm:
        return {"is_member": True, "role_in_committee": cm.role_in_committee}
    return {"is_member": False}
