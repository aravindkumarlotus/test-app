import uuid
from sqlalchemy import Column, Integer, String, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


def _gen_invite_code() -> str:
    return uuid.uuid4().hex[:8].upper()


class Church(Base):
    __tablename__ = "churches"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    location = Column(String(300))
    diocese = Column(String(200))
    phone = Column(String(30))
    email = Column(String(200))
    description = Column(Text)
    invite_code = Column(String(20), unique=True, nullable=False, default=_gen_invite_code)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # relationships
    user_roles = relationship("UserChurchRole", back_populates="church", cascade="all, delete-orphan")
    families = relationship("Family", back_populates="church", cascade="all, delete-orphan")
    events = relationship("Event", back_populates="church", cascade="all, delete-orphan")
    committees = relationship("Committee", back_populates="church", cascade="all, delete-orphan")
    feed_posts = relationship("FeedPost", back_populates="church", cascade="all, delete-orphan")
    announcements = relationship("Announcement", back_populates="church", cascade="all, delete-orphan")
