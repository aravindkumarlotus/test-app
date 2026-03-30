"""Donations schema - categories, donations, receipts

Revision ID: 004
Revises: 003
Create Date: 2026-03-20

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '004_donations'
down_revision: Union[str, None] = '003_bible_progress'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create enum types
    payment_method_enum = postgresql.ENUM('cash', 'bank', 'online', name='payment_method_enum', create_type=True)
    payment_method_enum.create(op.get_bind(), checkfirst=True)
    
    payment_status_enum = postgresql.ENUM('completed', 'pending', 'failed', name='payment_status_enum', create_type=True)
    payment_status_enum.create(op.get_bind(), checkfirst=True)
    
    # Create donation_categories table
    op.create_table(
        'donation_categories',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('church_id', sa.Integer, sa.ForeignKey('churches.id'), nullable=False),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('idx_donation_categories_church_id', 'donation_categories', ['church_id'])
    
    # Create donations table
    op.create_table(
        'donations',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('church_id', sa.Integer, sa.ForeignKey('churches.id'), nullable=False),
        sa.Column('member_id', sa.Integer, sa.ForeignKey('member_profiles.id'), nullable=False),
        sa.Column('category_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('donation_categories.id'), nullable=False),
        sa.Column('amount', sa.Numeric(12, 2), nullable=False),
        sa.Column('payment_method', postgresql.ENUM('cash', 'bank', 'online', name='payment_method_enum', create_type=False), nullable=False, server_default='cash'),
        sa.Column('payment_status', postgresql.ENUM('completed', 'pending', 'failed', name='payment_status_enum', create_type=False), nullable=False, server_default='completed'),
        sa.Column('transaction_id', sa.String(200), nullable=True),
        sa.Column('notes', sa.Text, nullable=True),
        sa.Column('created_by', sa.Integer, sa.ForeignKey('users.id'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('idx_donations_member_id', 'donations', ['member_id'])
    op.create_index('idx_donations_category_id', 'donations', ['category_id'])
    op.create_index('idx_donations_created_at', 'donations', ['created_at'])
    op.create_index('idx_donations_church_id', 'donations', ['church_id'])
    
    # Create donation_receipts table
    op.create_table(
        'donation_receipts',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('donation_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('donations.id'), unique=True, nullable=False),
        sa.Column('receipt_number', sa.String(50), unique=True, nullable=False),
        sa.Column('file_path', sa.String(500), nullable=True),
        sa.Column('file_url', sa.String(500), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('idx_donation_receipts_donation_id', 'donation_receipts', ['donation_id'])
    op.create_index('idx_donation_receipts_receipt_number', 'donation_receipts', ['receipt_number'])


def downgrade() -> None:
    op.drop_table('donation_receipts')
    op.drop_table('donations')
    op.drop_table('donation_categories')
    op.execute('DROP TYPE IF EXISTS payment_method_enum')
    op.execute('DROP TYPE IF EXISTS payment_status_enum')
