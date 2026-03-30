"""Script to initialize essential database records (e.g., Roles) for a fresh production deployment."""

import sys
import os
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

# Load environment variables from .env (look in backend directory)
script_dir = Path(__file__).parent
backend_dir = script_dir.parent  # app -> backend
env_path = backend_dir / ".env"
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                key, value = line.split('=', 1)
                os.environ[key.strip()] = value.strip()

from app.database import SessionLocal, engine, Base
from app.models.role import Role

def init_db():
    db = None
    try:
        # 1. Create all tables
        print("🔨 Creating database tables...")
        import app.models  # Ensure all models are loaded
        Base.metadata.create_all(bind=engine)
        print("✅ Tables created.")

        db = SessionLocal()
        # Seed core roles
        ROLES = ["Super Admin", "Church Admin", "Priest", "Committee Member", "Member"]
        added = 0
        for name in ROLES:
            existing = db.query(Role).filter(Role.name == name).first()
            if not existing:
                db.add(Role(name=name))
                added += 1
        db.commit()
        if added > 0:
            print(f"✅ Successfully initialized database with {added} core roles.")
        else:
            print("ℹ️ Core roles already exist.")
            
    except Exception as e:
        if db:
            db.rollback()
        print(f"❌ Error initializing DB: {e}")
        raise
    finally:
        if db:
            db.close()

if __name__ == "__main__":
    init_db()
