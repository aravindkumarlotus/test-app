"""merge_bible_and_profile

Revision ID: f4ae759366a5
Revises: a1b2c3d4e5f6, 002_bible_schema
Create Date: 2026-03-20 12:23:05.692134
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


# revision identifiers
revision: str = 'f4ae759366a5'
down_revision: Union[str, None] = ('a1b2c3d4e5f6', '002_bible_schema')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
