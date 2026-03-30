"""Script to seed a Super Admin user from the command line."""
import sys
import os
import argparse

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from app.database import SessionLocal
from app.models.user import User
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def main():
    parser = argparse.ArgumentParser(description="Create a Super Admin user.")
    parser.add_argument("email", type=str, help="Email for the Super Admin")
    parser.add_argument("password", type=str, help="Password for the Super Admin")
    parser.add_argument("--name", type=str, default="Hibacu Labs Admin", help="Name of the Super Admin")
    
    args = parser.parse_args()
    
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == args.email).first()
        if user:
            print(f"User {args.email} already exists. Elevating to Super Admin...")
            user.is_superadmin = True
            db.commit()
            print("✅ User is now a Super Admin.")
        else:
            print(f"Creating new Super Admin: {args.email}...")
            hashed_pwd = pwd_context.hash(args.password)
            new_user = User(
                name=args.name,
                email=args.email,
                password_hash=hashed_pwd,
                is_active=True,
                is_superadmin=True
            )
            db.add(new_user)
            db.commit()
            print("✅ Super Admin created successfully.")
    except Exception as e:
        db.rollback()
        print(f"❌ Error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    main()
