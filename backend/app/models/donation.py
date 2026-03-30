"""Donation models — categories, donations, and receipts."""

import uuid
from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import Column, String, Text, Numeric, DateTime, ForeignKey, Enum, Index, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class PaymentMethod(str, PyEnum):
    CASH = "cash"
    BANK = "bank"
    ONLINE = "online"


class PaymentStatus(str, PyEnum):
    COMPLETED = "completed"
    PENDING = "pending"
    FAILED = "failed"


class DonationCategory(Base):
    __tablename__ = "donation_categories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    church_id = Column(Integer, ForeignKey("churches.id"), nullable=False)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    donations = relationship("Donation", back_populates="category")

    __table_args__ = (
        Index("idx_donation_categories_church_id", "church_id"),
    )


class Donation(Base):
    __tablename__ = "donations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    church_id = Column(Integer, ForeignKey("churches.id"), nullable=False)
    member_id = Column(Integer, ForeignKey("member_profiles.id"), nullable=False)
    category_id = Column(UUID(as_uuid=True), ForeignKey("donation_categories.id"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    payment_method = Column(
        Enum(PaymentMethod, name="payment_method_enum", create_type=True),
        default=PaymentMethod.CASH,
        nullable=False
    )
    payment_status = Column(
        Enum(PaymentStatus, name="payment_status_enum", create_type=True),
        default=PaymentStatus.COMPLETED,
        nullable=False
    )
    transaction_id = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    category = relationship("DonationCategory", back_populates="donations")
    receipts = relationship("DonationReceipt", back_populates="donation", uselist=False)
    member = relationship("MemberProfile", foreign_keys=[member_id])
    creator = relationship("User", foreign_keys=[created_by])

    __table_args__ = (
        Index("idx_donations_member_id", "member_id"),
        Index("idx_donations_category_id", "category_id"),
        Index("idx_donations_created_at", "created_at"),
        Index("idx_donations_church_id", "church_id"),
    )


class DonationReceipt(Base):
    __tablename__ = "donation_receipts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    donation_id = Column(UUID(as_uuid=True), ForeignKey("donations.id"), unique=True, nullable=False)
    receipt_number = Column(String(50), unique=True, nullable=False)
    file_path = Column(String(500), nullable=True)
    file_url = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    donation = relationship("Donation", back_populates="receipts")

    __table_args__ = (
        Index("idx_donation_receipts_donation_id", "donation_id"),
        Index("idx_donation_receipts_receipt_number", "receipt_number"),
    )
