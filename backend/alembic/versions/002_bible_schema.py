"""Add Bible tables

Revision ID: 002_bible_schema
Revises: 001_initial_schema
Create Date: 2024-01-01 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "002_bible_schema"
down_revision: Union[str, None] = "001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "bible_books",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("book_number", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("malayalam_name", sa.String(length=200), nullable=True),
        sa.Column("testament", sa.String(length=20), nullable=False),
        sa.Column("total_chapters", sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_bible_books_id", "bible_books", ["id"])
    op.create_index("ix_bible_books_book_number", "bible_books", ["book_number"], unique=True)
    op.create_index("ix_bible_books_name", "bible_books", ["name"])
    op.create_index("ix_bible_books_testament", "bible_books", ["testament"])

    op.create_table(
        "bible_verses",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("book_id", sa.Integer(), nullable=False),
        sa.Column("chapter", sa.Integer(), nullable=False),
        sa.Column("verse", sa.Integer(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("search_vector", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["book_id"], ["bible_books.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_bible_verses_id", "bible_verses", ["id"])
    op.create_index("ix_bible_verses_book_id", "bible_verses", ["book_id"])
    op.create_index("ix_bible_verses_chapter", "bible_verses", ["chapter"])
    op.create_index("ix_bible_verses_verse", "bible_verses", ["verse"])
    op.create_index("ix_bible_verses_book_chapter", "bible_verses", ["book_id", "chapter"])
    op.create_index("ix_bible_verses_book_chapter_verse", "bible_verses", ["book_id", "chapter", "verse"])

    op.execute("""
        COMMENT ON TABLE bible_verses IS 'Malayalam Bible verses with full-text search support';
    """)


def downgrade() -> None:
    op.drop_index("ix_bible_verses_book_chapter_verse", table_name="bible_verses")
    op.drop_index("ix_bible_verses_book_chapter", table_name="bible_verses")
    op.drop_index("ix_bible_verses_verse", table_name="bible_verses")
    op.drop_index("ix_bible_verses_chapter", table_name="bible_verses")
    op.drop_index("ix_bible_verses_book_id", table_name="bible_verses")
    op.drop_index("ix_bible_verses_id", table_name="bible_verses")
    op.drop_table("bible_verses")

    op.drop_index("ix_bible_books_testament", table_name="bible_books")
    op.drop_index("ix_bible_books_name", table_name="bible_books")
    op.drop_index("ix_bible_books_book_number", table_name="bible_books")
    op.drop_index("ix_bible_books_id", table_name="bible_books")
    op.drop_table("bible_books")
