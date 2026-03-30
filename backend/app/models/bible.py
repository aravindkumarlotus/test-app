from sqlalchemy import Column, Integer, String, Text, Index, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class BibleBook(Base):
    __tablename__ = "bible_books"

    id = Column(Integer, primary_key=True, index=True)
    book_number = Column(Integer, unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False, index=True)
    malayalam_name = Column(String(200))
    testament = Column(String(20), nullable=False, index=True)
    total_chapters = Column(Integer, default=0)

    verses = relationship("BibleVerse", back_populates="book", cascade="all, delete-orphan")


class BibleVerse(Base):
    __tablename__ = "bible_verses"

    id = Column(Integer, primary_key=True, index=True)
    book_id = Column(Integer, ForeignKey("bible_books.id", ondelete="CASCADE"), nullable=False, index=True)
    chapter = Column(Integer, nullable=False, index=True)
    verse = Column(Integer, nullable=False, index=True)
    content = Column(Text, nullable=False)
    search_vector = Column(Text)

    book = relationship("BibleBook", back_populates="verses")

    __table_args__ = (
        Index("ix_bible_verses_book_chapter", "book_id", "chapter"),
        Index("ix_bible_verses_book_chapter_verse", "book_id", "chapter", "verse"),
    )
