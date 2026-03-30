from sqlalchemy import Column, Integer, String
from app.database import Base


class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False)

    # Seeded values:
    # 1 - Super Admin
    # 2 - Church Admin
    # 3 - Priest
    # 4 - Committee Member
    # 5 - Member
