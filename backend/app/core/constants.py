"""Application constants for role names, permissions, etc."""

from typing import FrozenSet

# Role names
class Roles:
    SUPER_ADMIN = "Super Admin"
    CHURCH_ADMIN = "Church Admin"
    PRIEST = "Priest"
    COMMITTEE_MEMBER = "Committee Member"
    MEMBER = "Member"
    
    @classmethod
    def all(cls) -> FrozenSet[str]:
        return frozenset({
            cls.SUPER_ADMIN,
            cls.CHURCH_ADMIN,
            cls.PRIEST,
            cls.COMMITTEE_MEMBER,
            cls.MEMBER,
        })
    
    @classmethod
    def admin_roles(cls) -> FrozenSet[str]:
        return frozenset({cls.SUPER_ADMIN, cls.CHURCH_ADMIN, cls.PRIEST})
    
    @classmethod
    def can_manage_members(cls) -> FrozenSet[str]:
        return cls.admin_roles()
    
    @classmethod
    def can_create_events(cls) -> FrozenSet[str]:
        return cls.admin_roles()
    
    @classmethod
    def can_manage_donations(cls) -> FrozenSet[str]:
        return cls.admin_roles()
    
    @classmethod
    def can_create_global_events(cls) -> FrozenSet[str]:
        return cls.admin_roles()


# Permission actions
class Actions:
    READ = "read"
    WRITE = "write"
    DELETE = "delete"
    MANAGE = "manage"
    ADMIN = "admin"


# Resource types
class Resources:
    USERS = "users"
    CHURCHES = "churches"
    MEMBERS = "members"
    FAMILIES = "families"
    EVENTS = "events"
    COMMITTEES = "committees"
    DONATIONS = "donations"
    FEED = "feed"
    MESSAGES = "messages"
    PRAYERS = "prayers"
    ANNOUNCEMENTS = "announcements"
    BIBLE = "bible"


# API Constants
class API:
    MAX_PAGE_SIZE = 100
    DEFAULT_PAGE_SIZE = 20
    MAX_UPLOAD_SIZE_MB = 10
    RATE_LIMIT_LOGIN = 5
    RATE_LIMIT_REGISTER = 10
    RATE_LIMIT_API = 100


# Token settings
class TokenSettings:
    ACCESS_TOKEN_EXPIRE_MINUTES = 30
    REFRESH_TOKEN_EXPIRE_DAYS = 7
    BLACKLIST_TTL_SECONDS = 604800  # 7 days
