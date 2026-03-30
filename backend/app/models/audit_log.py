"""Audit logging for sensitive operations."""

import json
from datetime import datetime, timezone
from enum import Enum
from typing import Optional, Any

from sqlalchemy import Column, Integer, String, Text, DateTime, Index, Enum as SQLEnum
from sqlalchemy.orm import Session

from app.database import Base


class AuditAction(str, Enum):
    USER_LOGIN = "user_login"
    USER_LOGOUT = "user_logout"
    USER_REGISTER = "user_register"
    ROLE_CHANGE = "role_change"
    CHURCH_CREATE = "church_create"
    CHURCH_DELETE = "church_delete"
    DONATION_CREATE = "donation_create"
    DONATION_DELETE = "donation_delete"
    USER_ACTIVATE = "user_activate"
    USER_DEACTIVATE = "user_deactivate"
    PASSWORD_CHANGE = "password_change"
    SENSITIVE_DATA_ACCESS = "sensitive_data_access"


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    actor_id = Column(Integer, nullable=True)
    actor_email = Column(String(200), nullable=True)
    action = Column(String(50), nullable=False)
    resource_type = Column(String(50), nullable=True)
    resource_id = Column(String(100), nullable=True)
    details = Column(Text, nullable=True)
    ip_address = Column(String(50), nullable=True)
    user_agent = Column(String(500), nullable=True)

    __table_args__ = (
        Index("idx_audit_actor_id", "actor_id"),
        Index("idx_audit_action", "action"),
        Index("idx_audit_timestamp", "timestamp"),
        Index("idx_audit_resource", "resource_type", "resource_id"),
    )


def log_audit(
    db: Session,
    action: AuditAction,
    actor_id: Optional[int] = None,
    actor_email: Optional[str] = None,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    details: Optional[dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
) -> AuditLog:
    """Create an audit log entry."""
    log_entry = AuditLog(
        actor_id=actor_id,
        actor_email=actor_email,
        action=action.value if isinstance(action, AuditAction) else action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id else None,
        details=json.dumps(details) if details else None,
        ip_address=ip_address,
        user_agent=user_agent[:500] if user_agent else None,
    )
    db.add(log_entry)
    db.commit()
    return log_entry


def get_audit_logs(
    db: Session,
    actor_id: Optional[int] = None,
    action: Optional[str] = None,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
) -> list[AuditLog]:
    """Query audit logs with filters."""
    query = db.query(AuditLog)
    
    if actor_id:
        query = query.filter(AuditLog.actor_id == actor_id)
    if action:
        query = query.filter(AuditLog.action == action)
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type)
    if resource_id:
        query = query.filter(AuditLog.resource_id == str(resource_id))
    
    return query.order_by(AuditLog.timestamp.desc()).offset(offset).limit(limit).all()
