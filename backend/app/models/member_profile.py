from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, Date, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class MemberProfile(Base):
    """
    Extended profile information for a user within a specific church.
    Each user can have a separate profile per church.
    """
    __tablename__ = "member_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    church_id = Column(Integer, ForeignKey("churches.id", ondelete="CASCADE"), nullable=False, index=True)
    address = Column(Text)
    occupation = Column(String(200))
    date_of_birth = Column(Date)
    marital_status = Column(String(30))
    anniversary_date = Column(Date)
    is_deceased = Column(Boolean, default=False)
    death_date = Column(Date, nullable=True)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user = relationship("User", back_populates="profiles")
