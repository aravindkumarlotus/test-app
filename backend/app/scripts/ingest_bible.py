"""Bible data ingestion script.

Downloads Malayalam Bible data from GitHub and imports it into the database.

Usage:
    python -m app.scripts.ingest_bible

Environment:
    DATABASE_URL - PostgreSQL connection string (optional, uses config default)
"""

import sys
import os
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

import requests
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from app.core.config import DATABASE_URL
from app.models.bible import BibleBook, BibleVerse
from app.database import Base, engine


BIBLE_CSV_URL = "https://raw.githubusercontent.com/godlytalias/Bible-Database/master/Malayalam/bible.csv"

BOOK_NAMES = {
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


def get_total_chapters() -> dict:
    return {
        0: 50, 1: 40, 2: 27, 3: 36, 4: 34, 5: 24, 6: 21, 7: 4,
        8: 31, 9: 24, 10: 22, 11: 25, 12: 29, 13: 36, 14: 10,
        15: 13, 16: 10, 17: 42, 18: 150, 19: 31, 20: 12, 21: 8,
        22: 66, 23: 52, 24: 5, 25: 48, 26: 12, 27: 14, 28: 3,
        29: 9, 30: 1, 31: 4, 32: 7, 33: 3, 34: 3, 35: 3,
        36: 2, 37: 14, 38: 4, 39: 28, 40: 16, 41: 24, 42: 21,
        43: 28, 44: 16, 45: 16, 46: 13, 47: 6, 48: 6, 49: 4,
        50: 4, 51: 5, 52: 3, 53: 6, 54: 4, 55: 3, 56: 1,
        57: 13, 58: 5, 59: 5, 60: 3, 61: 5, 62: 1, 63: 1,
        64: 1, 65: 22,
    }


def download_bible_csv() -> list:
    print(f"Downloading Bible data from {BIBLE_CSV_URL}...")
    response = requests.get(BIBLE_CSV_URL, timeout=60)
    response.raise_for_status()
    
    lines = response.text.strip().split("\n")
    print(f"Downloaded {len(lines)} verses")
    return lines


def parse_verse(line: str) -> tuple:
    parts = line.split("|")
    if len(parts) != 4:
        raise ValueError(f"Invalid line format: {line}")
    book_id = int(parts[0])
    chapter = int(parts[1])
    verse_num = int(parts[2])
    content = parts[3].strip()
    return book_id, chapter, verse_num, content


def create_tables():
    print("Creating tables if not exist...")
    Base.metadata.create_all(bind=engine)


def ingest_bible(download: bool = True):
    create_tables()
    
    Session = sessionmaker(bind=engine)
    db = Session()
    
    try:
        existing_count = db.query(BibleVerse).count()
        if existing_count > 0:
            print(f"Bible data already exists ({existing_count} verses). Skipping ingestion.")
            return
        
        book_objs = {}
        for book_num, (name, malayalam_name, testament) in BOOK_NAMES.items():
            book = db.query(BibleBook).filter(BibleBook.book_number == book_num).first()
            if not book:
                book = BibleBook(
                    book_number=book_num,
                    name=name,
                    malayalam_name=malayalam_name,
                    testament=testament,
                    total_chapters=get_total_chapters()[book_num]
                )
                db.add(book)
                db.flush()
            book_objs[book_num] = book
        
        db.commit()
        print(f"Created/verified {len(book_objs)} Bible books")
        
        if download:
            lines = download_bible_csv()
        else:
            csv_path = Path(__file__).parent.parent.parent / "malayalam_bible.csv"
            if not csv_path.exists():
                print(f"CSV file not found at {csv_path}. Use download=True to fetch from GitHub.")
                return
            with open(csv_path, "r", encoding="utf-8") as f:
                lines = f.read().strip().split("\n")
            print(f"Loaded {len(lines)} verses from local file")
        
        batch_size = 1000
        total_added = 0
        
        for i, line in enumerate(lines):
            try:
                book_id, chapter, verse_num, content = parse_verse(line)
                
                if book_id not in book_objs:
                    print(f"Warning: Unknown book_id {book_id}, skipping")
                    continue
                
                book = book_objs[book_id]
                
                verse = BibleVerse(
                    book_id=book.id,
                    chapter=chapter,
                    verse=verse_num,
                    content=content
                )
                db.add(verse)
                total_added += 1
                
                if (i + 1) % batch_size == 0:
                    db.commit()
                    print(f"Processed {i + 1}/{len(lines)} verses...")
                    
            except Exception as e:
                print(f"Error processing line {i + 1}: {e}")
                continue
        
        db.commit()
        print(f"\nBible ingestion complete!")
        print(f"Total verses added: {total_added}")
        
        verse_count = db.query(BibleVerse).count()
        print(f"Total verses in database: {verse_count}")
        
    except Exception as e:
        db.rollback()
        print(f"Error during ingestion: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Ingest Malayalam Bible data")
    parser.add_argument("--no-download", action="store_true", help="Use local CSV file instead of downloading")
    args = parser.parse_args()
    
    ingest_bible(download=not args.no_download)
