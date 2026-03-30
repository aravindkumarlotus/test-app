from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    church_id = Column(Integer, ForeignKey("churches.id", ondelete="CASCADE"), nullable=True, index=True)
    type = Column(String(50), nullable=False)  # event, message, feed, prayer, announcement
    title = Column(String(300), nullable=False)
    message = Column(Text)
    is_read = Column(Boolean, default=False, index=True)
    reference_id = Column(Integer)  # optional FK to related entity
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    user = relationship("User", back_populates="notifications")
