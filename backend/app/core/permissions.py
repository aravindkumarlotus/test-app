"""RBAC permission guards for FastAPI dependencies."""

from typing import List

from fastapi import Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.dependencies import get_db


def require_superadmin(user=Depends(get_current_user)):
    """Dependency that checks if the current user is a global Super Admin."""
    if not getattr(user, "is_superadmin", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Admin privileges required",
        )
    return user


def require_role(allowed_roles: List[str]):
    """
    Dependency factory that checks if the current user has one of the
    allowed roles *in any church*.  For church-scoped checks, use
    ``require_church_role`` instead.
    """

    def checker(user=Depends(get_current_user), db: Session = Depends(get_db)):
        from app.models.user_church_role import UserChurchRole
        from app.models.role import Role

        roles = (
            db.query(Role.name)
            .join(UserChurchRole, UserChurchRole.role_id == Role.id)
            .filter(UserChurchRole.user_id == user.id)
            .all()
        )
        user_role_names = {r[0] for r in roles}

        if not user_role_names.intersection(set(allowed_roles)):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have permission to access this resource",
            )
        return user

    return checker


def require_church_role(church_id_param: str, allowed_roles: List[str]):
    """
    Dependency factory that checks the user's role *within a specific church*.
    ``church_id_param`` is the name of the path/query parameter that holds
    the church ID.
    """

    def checker(
        user=Depends(get_current_user),
        db: Session = Depends(get_db),
        **kwargs,
    ):
        from app.models.user_church_role import UserChurchRole
        from app.models.role import Role

        # Try to get church_id from path params or user's primary church
        church_id = kwargs.get(church_id_param)
        if church_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Church context required",
            )

        ucr = (
            db.query(UserChurchRole)
            .join(Role, Role.id == UserChurchRole.role_id)
            .filter(
                UserChurchRole.user_id == user.id,
                UserChurchRole.church_id == church_id,
                Role.name.in_(allowed_roles),
            )
            .first()
        )

        if not ucr:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have the required role in this church",
            )
        return user

    return checker


def get_user_church_ids(user_id: int, db: Session) -> List[int]:
    """Return list of church IDs the user belongs to."""
    from app.models.user_church_role import UserChurchRole

    rows = (
        db.query(UserChurchRole.church_id)
        .filter(UserChurchRole.user_id == user_id)
        .all()
    )
    return [r[0] for r in rows]


def get_user_role_in_church(user_id: int, church_id: int, db: Session) -> str | None:
    """Return the user's role name in a specific church, or None."""
    from app.models.user_church_role import UserChurchRole
    from app.models.role import Role

    result = (
        db.query(Role.name)
        .join(UserChurchRole, UserChurchRole.role_id == Role.id)
        .filter(
            UserChurchRole.user_id == user_id,
            UserChurchRole.church_id == church_id,
        )
        .first()
    )
    return result[0] if result else None


def require_church_membership(church_id_param: str = "church_id"):
    """
    Dependency factory that verifies the current user is a member of
    the specified church. This prevents IDOR attacks where users could
    access/modify resources from churches they don't belong to.

    Super Admins have access to all churches.

    Usage:
        @router.get("/{church_id}")
        def list_items(
            church_id: int,
            user=Depends(require_church_membership()),
            ...
        ):
    """
    def checker(
        request: Request,
        user=Depends(get_current_user),
        db: Session = Depends(get_db),
    ):
        church_id = request.path_params.get(church_id_param)
        if church_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Church context required",
            )

        try:
            church_id = int(church_id)
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid church ID",
            )

        # Super admins can access all churches
        if getattr(user, "is_superadmin", False):
            return user

        if not is_member_of_church(user.id, church_id, db):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not a member of this church",
            )
        return user

    return checker


def is_member_of_church(user_id: int, church_id: int, db: Session) -> bool:
    """Return True if the user is a member of the specified church."""
    from app.models.user_church_role import UserChurchRole

    return (
        db.query(UserChurchRole)
        .filter(
            UserChurchRole.user_id == user_id,
            UserChurchRole.church_id == church_id,
        )
        .first()
    ) is not None
