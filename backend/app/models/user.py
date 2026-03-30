from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    family_name = Column(String(100))
    email = Column(String(200), unique=True, nullable=False, index=True)
    password_hash = Column(String(200), nullable=False)
    phone = Column(String(30))
    avatar_url = Column(Text)
    is_active = Column(Boolean, default=True, index=True)
    is_superadmin = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # relationships
    church_roles = relationship("UserChurchRole", back_populates="user", cascade="all, delete-orphan")
    profiles = relationship("MemberProfile", back_populates="user", cascade="all, delete-orphan")
    feed_posts = relationship("FeedPost", back_populates="author")
    notifications = relationship("Notification", back_populates="user")
