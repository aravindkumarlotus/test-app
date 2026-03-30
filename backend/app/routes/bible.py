"""Bible routes — Books, chapters, verses, search, and random verse."""

import random
from datetime import datetime, timezone
from typing import Optional, List
from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, or_

from app.dependencies import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.bible import BibleBook, BibleVerse
from app.models.bible_progress import BibleReadingProgress
from app.schemas.schemas import (
    BibleBookOut, BibleVerseOut, BibleChapterOut,
    BibleSearchResultOut, BibleRandomVerseOut
)
from pydantic import BaseModel

router = APIRouter(prefix="/api/bible", tags=["Bible"])

CACHE_TTL = 3600


@lru_cache(maxsize=1)
def get_books_mapping() -> dict:
    book_names = {
        0: ("Genesis", "ഉല്പത്തി", "Old"),
        1: ("Exodus", "പുറപ്പാട്", "Old"),
        2: ("Leviticus", "ലേവ്യങ്ങള്‍", "Old"),
        3: ("Numbers", "സംഖ്യ", "Old"),
        4: ("Deuteronomy", "ആവര്‍ത്തനവും", "Old"),
        5: ("Joshua", "യോശുവ", "Old"),
        6: ("Judges", "ന്യായാധിപന്‍മാര്‍", "Old"),
        7: ("Ruth", "രൂത്ത", "Old"),
        8: ("1 Samuel", "1 ശമൂവേല്‍", "Old"),
        9: ("2 Samuel", "2 ശമൂവേല്‍", "Old"),
        10: ("1 Kings", "1 രാജാക്കന്‍മാര്‍", "Old"),
        11: ("2 Kings", "2 രാജാക്കന്‍മാര്‍", "Old"),
        12: ("1 Chronicles", "1 കാലവൃത്തനം", "Old"),
        13: ("2 Chronicles", "2 കാലവൃത്തനം", "Old"),
        14: ("Ezra", "എസ്രാ", "Old"),
        15: ("Nehemiah", "നെഹെമ്യാവു", "Old"),
        16: ("Esther", "എസ്തേര്‍", "Old"),
        17: ("Job", "ഇയ്യോബ്", "Old"),
        18: ("Psalms", "കൃത്യങ്കങ്ങള്‍", "Old"),
        19: ("Proverbs", "സത്യവേദപുസ്തകം", "Old"),
        20: ("Ecclesiastes", "സഭാപണ്ഡിതന്‍", "Old"),
        21: ("Song of Solomon", "ഉത്തമ ഗീതം", "Old"),
        22: ("Isaiah", "യെശയ്യാവു", "Old"),
        23: ("Jeremiah", "യിരമ്യാവു", "Old"),
        24: ("Lamentations", "വിലാപങ്ങള്‍", "Old"),
        25: ("Ezekiel", "യെഹേസ്കേലിയേല്‍", "Old"),
        26: ("Daniel", "ദാനീയേല്‍", "Old"),
        27: ("Hosea", "ഹോസി", "Old"),
        28: ("Joel", "യോവേല്‍", "Old"),
        29: ("Amos", "ആമോസ്", "Old"),
        30: ("Obadiah", "ഒബദിയാ", "Old"),
        31: ("Jonah", "യോനാ", "Old"),
        32: ("Micah", "മീഖാ", "Old"),
        33: ("Nahum", "നഹൂം", "Old"),
        34: ("Habakkuk", "ഹബക്കൂക്", "Old"),
        35: ("Zephaniah", "സെഫനിയാ", "Old"),
        36: ("Haggai", "ഹഗ്ഗായി", "Old"),
        37: ("Zechariah", "സെഖരിയാ", "Old"),
        38: ("Malachi", "മലാഖി", "Old"),
        39: ("Matthew", "മത്തായി", "New"),
        40: ("Mark", "മര്‍ക്കോസ്", "New"),
        41: ("Luke", "ലൂക്കോസ്", "New"),
        42: ("John", "യോഹന്നാന്‍", "New"),
        43: ("Acts", "പ്രവൃത്തികള്‍", "New"),
        44: ("Romans", "റോമാ", "New"),
        45: ("1 Corinthians", "1 കൊരിന്തിയോസ്", "New"),
        46: ("2 Corinthians", "2 കൊരിന്തിയോസ്", "New"),
        47: ("Galatians", "ഗലാത്തിയോസ്", "New"),
        48: ("Ephesians", "എഫെസിയോസ്", "New"),
        49: ("Philippians", "ഫിലിപ്പിയോസ്", "New"),
        50: ("Colossians", "കൊലൊസ്സ്യോസ്", "New"),
        51: ("1 Thessalonians", "1 തെസ്സലൊനീക്യോസ്", "New"),
        52: ("2 Thessalonians", "2 തെസ്സലൊനീക്യോസ്", "New"),
        53: ("1 Timothy", "1 തിമൊഥി", "New"),
        54: ("2 Timothy", "2 തിമൊഥി", "New"),
        55: ("Titus", "തീത്തൊ", "New"),
        56: ("Philemon", "ഫിലേമോന്‍", "New"),
        57: ("Hebrews", "എബ്രായര്‍", "New"),
        58: ("James", "യാക്കോബ്", "New"),
        59: ("1 Peter", "1 പത്രോസ്", "New"),
        60: ("2 Peter", "2 പത്രോസ്", "New"),
        61: ("1 John", "1 യോഹന്നാന്‍", "New"),
        62: ("2 John", "2 യോഹന്നാന്‍", "New"),
        63: ("3 John", "3 യോഹന്നാന്‍", "New"),
        64: ("Jude", "യൂദാ", "New"),
        65: ("Revelation", "വെളിപാട്", "New"),
    }
    return book_names


@router.get("/books")
def list_books(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all Bible books grouped by testament."""
    books = db.query(BibleBook).order_by(BibleBook.book_number).all()
    
    if not books:
        books_mapping = get_books_mapping()
        # Accurate chapter counts for all 66 books
        chapter_counts = {
            0: 50, 1: 40, 2: 27, 3: 36, 4: 34, 5: 24, 6: 21, 7: 4, 8: 31, 9: 24,
            10: 22, 11: 25, 12: 29, 13: 36, 14: 10, 15: 13, 16: 10, 17: 42, 18: 150,
            19: 31, 20: 12, 21: 8, 22: 66, 23: 52, 24: 5, 25: 48, 26: 12, 27: 14,
            28: 3, 29: 9, 30: 1, 31: 4, 32: 7, 33: 3, 34: 3, 35: 3, 36: 2, 37: 14,
            38: 4, 39: 28, 40: 16, 41: 24, 42: 21, 43: 28, 44: 16, 45: 16, 46: 13,
            47: 6, 48: 6, 49: 4, 50: 4, 51: 5, 52: 3, 53: 6, 54: 4, 55: 3, 56: 1,
            57: 13, 58: 5, 59: 5, 60: 3, 61: 5, 62: 1, 63: 1, 64: 1, 65: 22,
        }
        for book_num, (name, malayalam_name, testament) in books_mapping.items():
            book = BibleBook(
                book_number=book_num,
                name=name,
                malayalam_name=malayalam_name,
                testament=testament,
                total_chapters=chapter_counts.get(book_num, 1)
            )
            db.add(book)
        db.commit()
        books = db.query(BibleBook).order_by(BibleBook.book_number).all()

    old_testament = [b for b in books if b.testament == "Old"]
    new_testament = [b for b in books if b.testament == "New"]

    return {
        "old_testament": [BibleBookOut.model_validate(b) for b in old_testament],
        "new_testament": [BibleBookOut.model_validate(b) for b in new_testament],
    }


@router.get("/{book_name}/{chapter}")
def get_chapter(
    book_name: str,
    chapter: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get all verses in a specific chapter."""
    book = db.query(BibleBook).filter(
        func.lower(func.replace(BibleBook.name, " ", "_")) == book_name.lower()
    ).first()
    
    if not book:
        for b in db.query(BibleBook).all():
            if b.name.lower().replace(" ", "-") == book_name.lower() or \
               str(b.book_number) == book_name.lower():
                book = b
                break
    
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    verses = db.query(BibleVerse).filter(
        BibleVerse.book_id == book.id,
        BibleVerse.chapter == chapter
    ).order_by(BibleVerse.verse).all()

    if not verses and chapter == 1:
        raise HTTPException(status_code=404, detail="Chapter not found")

    total_verses = db.query(func.count(BibleVerse.id)).filter(
        BibleVerse.book_id == book.id,
        BibleVerse.chapter == chapter
    ).scalar() or 0

    return {
        "book_id": book.id,
        "book_name": book.name,
        "malayalam_name": book.malayalam_name,
        "testament": book.testament,
        "chapter": chapter,
        "total_verses": total_verses,
        "verses": [BibleVerseOut.model_validate(v) for v in verses],
    }


@router.get("/{book_name}/{chapter}/{verse}")
def get_verse(
    book_name: str,
    chapter: int,
    verse: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a specific verse."""
    book = db.query(BibleBook).filter(
        func.lower(func.replace(BibleBook.name, " ", "_")) == book_name.lower()
    ).first()
    
    if not book:
        for b in db.query(BibleBook).all():
            if b.name.lower().replace(" ", "-") == book_name.lower() or \
               str(b.book_number) == book_name.lower():
                book = b
                break
    
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    verse_obj = db.query(BibleVerse).filter(
        BibleVerse.book_id == book.id,
        BibleVerse.chapter == chapter,
        BibleVerse.verse == verse
    ).first()

    if not verse_obj:
        raise HTTPException(status_code=404, detail="Verse not found")

    return BibleVerseOut.model_validate(verse_obj)


@router.get("/search")
def search_bible(
    q: str = Query(..., min_length=2, description="Search query"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Search Bible verses by keyword."""
    search_term = f"%{q}%"
    
    query = db.query(BibleVerse, BibleBook).join(
        BibleBook, BibleVerse.book_id == BibleBook.id
    ).filter(
        BibleVerse.content.ilike(search_term)
    )
    
    total = query.count()
    results = query.order_by(
        BibleBook.book_number, BibleVerse.chapter, BibleVerse.verse
    ).offset((page - 1) * per_page).limit(per_page).all()

    items = []
    for verse, book in results:
        items.append({
            "id": verse.id,
            "book_id": book.id,
            "book_name": book.name,
            "chapter": verse.chapter,
            "verse": verse.verse,
            "content": verse.content,
        })

    return {
        "items": items,
        "total": total,
        "page": page,
        "per_page": per_page,
        "query": q,
    }


@router.get("/random-verse")
def get_random_verse(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get a random Bible verse."""
    total = db.query(func.count(BibleVerse.id)).scalar()
    if total == 0:
        raise HTTPException(status_code=404, detail="No verses found")

    random_offset = random.randint(0, total - 1)
    verse = db.query(BibleVerse).offset(random_offset).limit(1).first()
    
    if not verse:
        raise HTTPException(status_code=404, detail="No verses found")

    book = db.query(BibleBook).filter(BibleBook.id == verse.book_id).first()

    return {
        "book_name": book.name if book else "Unknown",
        "malayalam_name": book.malayalam_name if book else None,
        "chapter": verse.chapter,
        "verse": verse.verse,
        "content": verse.content,
    }


class ReadingProgressUpdate(BaseModel):
    book_id: int
    chapter: int
    verse: int = 1
    is_completed: bool = False


class ReadingProgressOut(BaseModel):
    id: int
    book_id: int
    book_name: str
    book_name_malayalam: Optional[str] = None
    testament: str
    chapter: int
    verse: int
    is_completed: bool
    last_read_at: Optional[str] = None
    total_chapters: Optional[int] = None
    progress_percent: Optional[float] = None


@router.get("/progress")
def get_reading_progress(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get user's reading progress."""
    progress_records = (
        db.query(BibleReadingProgress, BibleBook)
        .join(BibleBook, BibleReadingProgress.book_id == BibleBook.id)
        .filter(BibleReadingProgress.user_id == user.id)
        .order_by(BibleReadingProgress.last_read_at.desc())
        .all()
    )

    items = []
    for progress, book in progress_records:
        progress_percent = 0.0
        if book.total_chapters and book.total_chapters > 0:
            progress_percent = round((progress.chapter / book.total_chapters) * 100, 1)
        
        items.append({
            "id": progress.id,
            "book_id": book.id,
            "book_name": book.name,
            "book_name_malayalam": book.malayalam_name,
            "testament": book.testament,
            "chapter": progress.chapter,
            "verse": progress.verse,
            "is_completed": progress.is_completed,
            "last_read_at": progress.last_read_at.isoformat() if progress.last_read_at else None,
            "total_chapters": book.total_chapters,
            "progress_percent": progress_percent,
        })

    total_books = db.query(BibleBook).count()
    completed_books = db.query(func.count(BibleReadingProgress.id)).filter(
        BibleReadingProgress.user_id == user.id,
        BibleReadingProgress.is_completed == True
    ).scalar() or 0

    return {
        "items": items,
        "total": len(items),
        "completed_books": completed_books,
        "total_books": total_books,
    }


@router.put("/progress")
def update_reading_progress(
    data: ReadingProgressUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update or create reading progress for a book."""
    book = db.query(BibleBook).filter(BibleBook.id == data.book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    progress = (
        db.query(BibleReadingProgress)
        .filter(
            BibleReadingProgress.user_id == user.id,
            BibleReadingProgress.book_id == data.book_id
        )
        .first()
    )

    if progress:
        progress.chapter = data.chapter
        progress.verse = data.verse
        progress.is_completed = data.is_completed
        progress.last_read_at = datetime.now(timezone.utc)
    else:
        progress = BibleReadingProgress(
            user_id=user.id,
            book_id=data.book_id,
            chapter=data.chapter,
            verse=data.verse,
            is_completed=data.is_completed,
        )
        db.add(progress)

    db.commit()
    db.refresh(progress)

    return {"message": "Progress updated", "book_id": data.book_id}


@router.delete("/progress/{book_id}")
def delete_reading_progress(
    book_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete reading progress for a book."""
    progress = (
        db.query(BibleReadingProgress)
        .filter(
            BibleReadingProgress.user_id == user.id,
            BibleReadingProgress.book_id == book_id
        )
        .first()
    )

    if not progress:
        raise HTTPException(status_code=404, detail="Progress not found")

    db.delete(progress)
    db.commit()

    return {"message": "Progress deleted"}
