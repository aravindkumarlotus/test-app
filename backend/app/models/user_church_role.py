from sqlalchemy import Column, Integer, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base


class UserChurchRole(Base):
    """
    Junction table: maps a user to a church with a specific role.
    Enables multi-tenancy – one user can belong to multiple churches
    with different roles in each.
    """
    __tablename__ = "user_church_roles"
    __table_args__ = (
        UniqueConstraint("user_id", "church_id", name="uq_user_church"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    church_id = Column(Integer, ForeignKey("churches.id", ondelete="CASCADE"), nullable=False, index=True)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=False, index=True)

    user = relationship("User", back_populates="church_roles")
    church = relationship("Church", back_populates="user_roles")
    role = relationship("Role")
