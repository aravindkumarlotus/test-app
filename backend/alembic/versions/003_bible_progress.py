"""Add Bible reading progress table

Revision ID: 003_bible_progress
Revises: f4ae759366a5
Create Date: 2024-01-01 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "003_bible_progress"
down_revision: Union[str, None] = "f4ae759366a5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "bible_reading_progress",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("book_id", sa.Integer(), nullable=False),
        sa.Column("chapter", sa.Integer(), nullable=False),
        sa.Column("verse", sa.Integer(), nullable=True, server_default="1"),
        sa.Column("is_completed", sa.Boolean(), nullable=True, server_default="false"),
        sa.Column("last_read_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["book_id"], ["bible_books.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_bible_progress_user_id", "bible_reading_progress", ["user_id"])
    op.create_index("ix_bible_progress_book_id", "bible_reading_progress", ["book_id"])
    op.create_index("ix_bible_progress_user_book", "bible_reading_progress", ["user_id", "book_id"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_bible_progress_user_book", table_name="bible_reading_progress")
    op.drop_index("ix_bible_progress_book_id", table_name="bible_reading_progress")
    op.drop_index("ix_bible_progress_user_id", table_name="bible_reading_progress")
    op.drop_table("bible_reading_progress")
