"""Script to create the first Super Admin user."""

import sys
import os
import getpass

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from app.database import SessionLocal
from app.models.user import User
from app.models.role import Role
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def create_super_admin():
    print("=" * 50)
    print("Super Admin Creation")
    print("=" * 50)
    
    db = SessionLocal()
    try:
        # Check if any super admin exists
        super_admin_role = db.query(Role).filter(Role.name == "Super Admin").first()
        if not super_admin_role:
            print("❌ Error: Super Admin role not found. Run init_db.py first.")
            return

        existing_super_admins = db.query(User).filter(User.is_superadmin == True).count()
        if existing_super_admins > 0:
            print(f"ℹ️  There are already {existing_super_admins} Super Admin(s) in the system.")
            email = input("Enter email of user to make Super Admin (or press Enter to skip): ").strip()
            if not email:
                print("Skipped.")
                return
            
            user = db.query(User).filter(User.email == email.lower()).first()
            if not user:
                print(f"❌ User with email '{email}' not found.")
                return
            
            # Add Super Admin role and set flag
            user.is_superadmin = True
            user_role = db.query(Role).filter(Role.name == "Member").first()
            
            # Check if user has any church role
            from app.models.user_church_role import UserChurchRole
            if user_role:
                existing = db.query(UserChurchRole).filter(
                    UserChurchRole.user_id == user.id
                ).first()
                if not existing:
                    db.add(UserChurchRole(user_id=user.id, role_id=user_role.id))
            
            db.commit()
            print(f"✅ {user.name} ({user.email}) is now a Super Admin!")
            return

        print("\n📝 Creating the first Super Admin user...\n")
        
        email = input("Email: ").strip().lower()
        if not email:
            print("❌ Email is required.")
            return
            
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            print(f"ℹ️  User already exists: {existing.name}")
            make_super = input("Make this user a Super Admin? (y/n): ").strip().lower()
            if make_super == 'y':
                existing.is_superadmin = True
                db.commit()
                print(f"✅ {existing.name} is now a Super Admin!")
            return

        name = input("Name: ").strip()
        if not name:
            print("❌ Name is required.")
            return

        password = getpass.getpass("Password (min 8 chars with letters and numbers): ")
        if len(password) < 8:
            print("❌ Password must be at least 8 characters.")
            return
        if not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
            print("❌ Password must contain both letters and numbers.")
            return

        # Create user
        user = User(
            name=name,
            email=email,
            password_hash=pwd_context.hash(password),
            is_superadmin=True,
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        
        # Add Member role
        member_role = db.query(Role).filter(Role.name == "Member").first()
        if member_role:
            from app.models.user_church_role import UserChurchRole
            db.add(UserChurchRole(user_id=user.id, role_id=member_role.id))
            db.commit()

        print(f"\n✅ Super Admin created successfully!")
        print(f"   Name: {user.name}")
        print(f"   Email: {user.email}")
        print(f"\n   You can now log in and create churches.")

    except Exception as e:
        db.rollback()
        print(f"❌ Error: {e}")
    finally:
        db.close()


if __name__ == "__main__":
    create_super_admin()
