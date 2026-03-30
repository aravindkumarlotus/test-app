"""Event routes — CRUD, registration, attendance, calendar views."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, or_
from datetime import date, datetime

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_role, require_church_membership
from app.models.user import User
from app.models.event import Event, EventRegistration
from app.models.notification import Notification
from app.schemas.schemas import EventCreate, EventUpdate

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.get("/{church_id}")
def list_events(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=100),
    event_type: str = Query(None, description="Filter by event type: global, personal, or all"),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """List events with optional filtering. Personal events only visible to creator."""
    query = db.query(Event).filter(Event.church_id == church_id)
    
    if event_type == "personal":
        query = query.filter(Event.event_type == "personal", Event.created_by == user.id)
    elif event_type == "global":
        query = query.filter(
            or_(Event.event_type != "personal", Event.created_by == user.id)
        )
    elif event_type != "all":
        query = query.filter(
            or_(Event.event_type != "personal", Event.created_by == user.id)
        )
    
    query = query.order_by(Event.event_date.desc(), Event.event_time.desc())
    total = query.count()
    events = query.offset((page - 1) * per_page).limit(per_page).all()

    result = []
    for e in events:
        reg_count = db.query(func.count(EventRegistration.id)).filter(EventRegistration.event_id == e.id).scalar()
        is_registered = db.query(EventRegistration).filter(
            EventRegistration.event_id == e.id, EventRegistration.user_id == user.id
        ).first() is not None
        result.append({
            "id": e.id, "church_id": e.church_id, "title": e.title,
            "description": e.description, "event_date": str(e.event_date),
            "event_time": e.event_time, "end_time": e.end_time,
            "location": e.location, "capacity": e.capacity, "created_by": e.created_by,
            "event_type": e.event_type, "is_private": e.is_private,
            "registration_count": reg_count or 0, "is_registered": is_registered,
        })
    return {"items": result, "total": total, "page": page, "per_page": per_page}


@router.get("/{church_id}/calendar")
def get_calendar_events(
    church_id: int,
    start_date: str = Query(..., description="Start date (YYYY-MM-DD)"),
    end_date: str = Query(..., description="End date (YYYY-MM-DD)"),
    event_type: str = Query(None, description="Filter by event type: global, personal"),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Get events for calendar view within date range."""
    try:
        start = datetime.strptime(start_date, "%Y-%m-%d").date()
        end = datetime.strptime(end_date, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")

    query = db.query(Event).filter(
        Event.church_id == church_id,
        Event.event_date >= start,
        Event.event_date <= end,
    )

    if event_type == "personal":
        query = query.filter(Event.event_type == "personal", Event.created_by == user.id)
    elif event_type == "global":
        query = query.filter(
            or_(Event.event_type != "personal", Event.created_by == user.id)
        )

    query = query.order_by(Event.event_date, Event.event_time)
    events = query.all()

    result = []
    for e in events:
        is_registered = db.query(EventRegistration).filter(
            EventRegistration.event_id == e.id, EventRegistration.user_id == user.id
        ).first() is not None
        result.append({
            "id": e.id, "title": e.title, "event_date": str(e.event_date),
            "event_time": e.event_time, "end_time": e.end_time,
            "location": e.location, "event_type": e.event_type,
            "is_private": e.is_private, "is_registered": is_registered,
            "created_by": e.created_by,
        })
    return result


@router.get("/{church_id}/my-events")
def get_my_events(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Get personal events for current user."""
    query = db.query(Event).filter(
        Event.church_id == church_id,
        Event.created_by == user.id,
        Event.event_type == "personal"
    ).order_by(Event.event_date.desc())
    
    total = query.count()
    events = query.offset((page - 1) * per_page).limit(per_page).all()

    result = []
    for e in events:
        reg_count = db.query(func.count(EventRegistration.id)).filter(EventRegistration.event_id == e.id).scalar()
        result.append({
            "id": e.id, "church_id": e.church_id, "title": e.title,
            "description": e.description, "event_date": str(e.event_date),
            "event_time": e.event_time, "end_time": e.end_time,
            "location": e.location, "capacity": e.capacity, "created_by": e.created_by,
            "event_type": e.event_type, "is_private": e.is_private,
            "registration_count": reg_count or 0,
        })
    return {"items": result, "total": total, "page": page, "per_page": per_page}


@router.post("/{church_id}")
def create_event(
    church_id: int,
    data: EventCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Create event. All users can create personal events, only admins can create global."""
    event_data = data.model_dump()
    
    if event_data.get("event_type") == "global":
        from app.models.user_church_role import UserChurchRole
        from app.models.role import Role
        user_role = (
            db.query(Role.name)
            .join(UserChurchRole, UserChurchRole.role_id == Role.id)
            .filter(UserChurchRole.user_id == user.id, UserChurchRole.church_id == church_id)
            .first()
        )
        if not user_role or user_role[0] not in ["Super Admin", "Church Admin", "Priest"]:
            raise HTTPException(status_code=403, detail="Only admins can create global events")
    else:
        event_data["event_type"] = "personal"
        event_data["is_private"] = event_data.get("is_private", True)

    event = Event(church_id=church_id, created_by=user.id, **event_data)
    db.add(event)
    db.commit()
    db.refresh(event)
    return {
        "id": event.id, "title": event.title, "event_date": str(event.event_date),
        "event_type": event.event_type, "is_private": event.is_private,
    }


@router.get("/{church_id}/{event_id}")
def get_event(
    church_id: int,
    event_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id, Event.church_id == church_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.event_type == "personal" and event.created_by != user.id:
        raise HTTPException(status_code=404, detail="Event not found")

    reg_count = db.query(func.count(EventRegistration.id)).filter(EventRegistration.event_id == event.id).scalar()
    is_registered = db.query(EventRegistration).filter(
        EventRegistration.event_id == event.id, EventRegistration.user_id == user.id
    ).first() is not None
    
    creator = db.query(User).filter(User.id == event.created_by).first()
    
    return {
        "id": event.id, "church_id": event.church_id, "title": event.title,
        "description": event.description, "event_date": str(event.event_date),
        "event_time": event.event_time, "end_time": event.end_time,
        "location": event.location, "capacity": event.capacity, "created_by": event.created_by,
        "creator_name": creator.name if creator else None,
        "event_type": event.event_type, "is_private": event.is_private,
        "registration_count": reg_count or 0, "is_registered": is_registered,
    }


@router.put("/{church_id}/{event_id}")
def update_event(
    church_id: int,
    event_id: int,
    data: EventUpdate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id, Event.church_id == church_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.created_by != user.id:
        from app.models.user_church_role import UserChurchRole
        from app.models.role import Role
        user_role = (
            db.query(Role.name)
            .join(UserChurchRole, UserChurchRole.role_id == Role.id)
            .filter(UserChurchRole.user_id == user.id, UserChurchRole.church_id == church_id)
            .first()
        )
        if not user_role or user_role[0] not in ["Super Admin", "Church Admin", "Priest"]:
            raise HTTPException(status_code=403, detail="Not authorized to edit this event")

    for key, val in data.model_dump(exclude_unset=True).items():
        setattr(event, key, val)
    db.commit()
    db.refresh(event)
    return {"id": event.id, "title": event.title}


@router.delete("/{church_id}/{event_id}")
def delete_event(
    church_id: int,
    event_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id, Event.church_id == church_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.created_by != user.id:
        from app.models.user_church_role import UserChurchRole
        from app.models.role import Role
        user_role = (
            db.query(Role.name)
            .join(UserChurchRole, UserChurchRole.role_id == Role.id)
            .filter(UserChurchRole.user_id == user.id, UserChurchRole.church_id == church_id)
            .first()
        )
        if not user_role or user_role[0] not in ["Super Admin", "Church Admin", "Priest"]:
            raise HTTPException(status_code=403, detail="Not authorized to delete this event")

    db.delete(event)
    db.commit()
    return {"message": "Event deleted"}


@router.post("/{church_id}/{event_id}/register")
def register_for_event(
    church_id: int,
    event_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id, Event.church_id == church_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.event_type == "personal" and event.created_by != user.id:
        raise HTTPException(status_code=404, detail="Event not found")

    existing = db.query(EventRegistration).filter(
        EventRegistration.event_id == event_id, EventRegistration.user_id == user.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Already registered")

    if event.capacity:
        current = db.query(func.count(EventRegistration.id)).filter(EventRegistration.event_id == event_id).scalar()
        if current >= event.capacity:
            raise HTTPException(status_code=400, detail="Event is full")

    reg = EventRegistration(event_id=event_id, user_id=user.id)
    db.add(reg)

    if event.created_by != user.id:
        notif = Notification(
            user_id=event.created_by, church_id=church_id,
            type="event", title="New registration",
            message=f"{user.name} registered for {event.title}",
            reference_id=event_id,
        )
        db.add(notif)

    db.commit()
    return {"message": "Registered successfully"}


@router.delete("/{church_id}/{event_id}/register")
def unregister_from_event(
    church_id: int,
    event_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id, Event.church_id == church_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    reg = db.query(EventRegistration).filter(
        EventRegistration.event_id == event_id, EventRegistration.user_id == user.id
    ).first()
    if not reg:
        raise HTTPException(status_code=400, detail="Not registered for this event")

    db.delete(reg)
    db.commit()
    return {"message": "Unregistered successfully"}


@router.get("/{church_id}/{event_id}/registrations")
def list_registrations(
    church_id: int,
    event_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id, Event.church_id == church_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.event_type == "personal" and event.created_by != user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    regs = (
        db.query(EventRegistration, User.name)
        .join(User, User.id == EventRegistration.user_id)
        .filter(EventRegistration.event_id == event_id)
        .all()
    )
    return [
        {"id": r.id, "event_id": r.event_id, "user_id": r.user_id,
         "user_name": name, "status": r.status}
        for r, name in regs
    ]


@router.put("/{church_id}/{event_id}/attendance/{registration_id}")
def mark_attendance(
    church_id: int,
    event_id: int,
    registration_id: int,
    status: str = Query("attended"),
    user: User = Depends(require_role(["Super Admin", "Church Admin", "Priest"])),
    db: Session = Depends(get_db),
):
    reg = db.query(EventRegistration).filter(EventRegistration.id == registration_id).first()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")
    reg.status = status
    db.commit()
    return {"message": "Attendance updated"}
