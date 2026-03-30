"""Add church_id to family_members and committee_members for multi-tenancy.

Revision ID: 005_add_church_id_multi_tenancy
Revises: f4ae759366a5_merge_bible_and_profile
Create Date: 2026-03-22
"""
from alembic import op
import sqlalchemy as sa


# revision identifiers
revision = '005_add_church_id_multi_tenancy'
down_revision = '004_donations'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add church_id to family_members
    op.add_column(
        'family_members',
        sa.Column('church_id', sa.Integer(), sa.ForeignKey('churches.id', ondelete='CASCADE'), nullable=True)
    )
    
    # Update existing family_members with church_id from their family
    op.execute("""
        UPDATE family_members 
        SET church_id = families.church_id 
        FROM families 
        WHERE family_members.family_id = families.id
    """)
    
    # Make church_id not nullable after populating
    op.alter_column('family_members', 'church_id', nullable=False)
    
    # Create index for faster queries
    op.create_index('ix_family_members_church_id', 'family_members', ['church_id'])
    
    # Add church_id to committee_members
    op.add_column(
        'committee_members',
        sa.Column('church_id', sa.Integer(), sa.ForeignKey('churches.id', ondelete='CASCADE'), nullable=True)
    )
    
    # Update existing committee_members with church_id from their committee
    op.execute("""
        UPDATE committee_members 
        SET church_id = committees.church_id 
        FROM committees 
        WHERE committee_members.committee_id = committees.id
    """)
    
    # Make church_id not nullable after populating
    op.alter_column('committee_members', 'church_id', nullable=False)
    
    # Create index for faster queries
    op.create_index('ix_committee_members_church_id', 'committee_members', ['church_id'])


def downgrade() -> None:
    op.drop_index('ix_committee_members_church_id', table_name='committee_members')
    op.drop_column('committee_members', 'church_id')
    
    op.drop_index('ix_family_members_church_id', table_name='family_members')
    op.drop_column('family_members', 'church_id')
