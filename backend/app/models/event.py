from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, Date, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    church_id = Column(Integer, ForeignKey("churches.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(300), nullable=False)
    description = Column(Text)
    event_date = Column(Date, nullable=False, index=True)
    event_time = Column(String(20))
    end_time = Column(String(20))
    location = Column(String(300))
    capacity = Column(Integer)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    event_type = Column(String(20), default="global")  # global, personal
    is_private = Column(Boolean, default=False)  # For personal events visibility
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    church = relationship("Church", back_populates="events")
    creator = relationship("User")
    registrations = relationship("EventRegistration", back_populates="event", cascade="all, delete-orphan")


class EventRegistration(Base):
    __tablename__ = "event_registrations"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(30), default="registered")  # registered, attended, cancelled
    registered_at = Column(DateTime(timezone=True), server_default=func.now())

    event = relationship("Event", back_populates="registrations")
    user = relationship("User")
