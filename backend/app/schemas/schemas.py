import re
from datetime import date, datetime
from typing import Optional, List
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------

class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: Optional[str] = None

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not re.search(r"[A-Za-z]", v):
            raise ValueError("Password must contain at least one letter")
        if not re.search(r"[0-9]", v):
            raise ValueError("Password must contain at least one digit")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserOut"


class TokenRefreshRequest(BaseModel):
    refresh_token: str


class JoinChurchRequest(BaseModel):
    invite_code: str


# ---------------------------------------------------------------------------
# User
# ---------------------------------------------------------------------------

class UserOut(BaseModel):
    id: int
    name: str
    family_name: Optional[str] = None
    email: str
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    is_active: bool = True

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    name: Optional[str] = None
    family_name: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None


class UserWithRoles(UserOut):
    churches: List["ChurchRoleOut"] = []


# ---------------------------------------------------------------------------
# Role
# ---------------------------------------------------------------------------

class RoleOut(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Church
# ---------------------------------------------------------------------------

class ChurchCreate(BaseModel):
    name: str
    location: Optional[str] = None
    diocese: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    description: Optional[str] = None


class ChurchUpdate(BaseModel):
    name: Optional[str] = None
    location: Optional[str] = None
    diocese: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    description: Optional[str] = None


class AssignAdminRequest(BaseModel):
    email: EmailStr


class ChurchOut(BaseModel):
    id: int
    name: str
    location: Optional[str] = None
    diocese: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    description: Optional[str] = None
    invite_code: str
    member_count: Optional[int] = None

    model_config = {"from_attributes": True}


class ChurchRoleOut(BaseModel):
    church_id: int
    church_name: str
    role: str


# ---------------------------------------------------------------------------
# Member Profile
# ---------------------------------------------------------------------------

class MemberProfileCreate(BaseModel):
    address: Optional[str] = None
    occupation: Optional[str] = None
    date_of_birth: Optional[date] = None
    marital_status: Optional[str] = None
    anniversary_date: Optional[date] = None
    notes: Optional[str] = None

    @field_validator("address", "occupation", "notes", mode="before")
    @classmethod
    def empty_str_to_none(cls, v):
        if v == "":
            return None
        return v

    @field_validator("marital_status", mode="before")
    @classmethod
    def validate_marital_status(cls, v):
        if v == "":
            return None
        if v is not None and v not in ("single", "married"):
            return None
        return v

    @field_validator("date_of_birth", "anniversary_date", mode="before")
    @classmethod
    def validate_dates(cls, v):
        if v == "" or v == "null":
            return None
        return v

    @model_validator(mode="after")
    def validate_anniversary_required(self):
        if self.marital_status == "married" and self.anniversary_date is None:
            raise ValueError("anniversary_date is required when marital_status is 'married'")
        return self


class MemberProfileUpdate(BaseModel):
    address: Optional[str] = None
    occupation: Optional[str] = None
    date_of_birth: Optional[date] = None
    marital_status: Optional[str] = None
    anniversary_date: Optional[date] = None
    notes: Optional[str] = None

    @field_validator("address", "occupation", "notes", mode="before")
    @classmethod
    def empty_str_to_none(cls, v):
        if v == "":
            return None
        return v

    @field_validator("marital_status", mode="before")
    @classmethod
    def validate_marital_status(cls, v):
        if v == "":
            return None
        if v is not None and v not in ("single", "married"):
            return None
        return v

    @field_validator("date_of_birth", mode="before")
    @classmethod
    def validate_date_of_birth(cls, v):
        if v == "" or v == "null":
            return None
        return v

    @field_validator("anniversary_date", mode="before")
    @classmethod
    def validate_anniversary_date(cls, v):
        if v == "" or v == "null":
            return None
        return v

    @model_validator(mode="after")
    def validate_anniversary_required(self):
        if self.marital_status == "married" and self.anniversary_date is None:
            raise ValueError("anniversary_date is required when marital_status is 'married'")
        return self


class MemberProfileOut(BaseModel):
    id: int
    user_id: int
    church_id: int
    address: Optional[str] = None
    occupation: Optional[str] = None
    date_of_birth: Optional[date] = None
    marital_status: Optional[str] = None
    anniversary_date: Optional[date] = None
    notes: Optional[str] = None

    model_config = {"from_attributes": True}


class MemberOut(BaseModel):
    """Combined user + profile for member listing."""
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    role: Optional[str] = None
    profile: Optional[MemberProfileOut] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Family
# ---------------------------------------------------------------------------

class FamilyCreate(BaseModel):
    name: str


class FamilyOut(BaseModel):
    id: int
    name: str
    church_id: int
    members: List["FamilyMemberOut"] = []

    model_config = {"from_attributes": True}


class FamilyMemberAdd(BaseModel):
    user_id: int
    relationship_type: Optional[str] = "member"


class FamilyMemberOut(BaseModel):
    id: int
    user_id: int
    user_name: Optional[str] = None
    relationship_type: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Event
# ---------------------------------------------------------------------------

class EventCreate(BaseModel):
    title: str
    description: Optional[str] = None
    event_date: date
    event_time: Optional[str] = None
    end_time: Optional[str] = None
    location: Optional[str] = None
    capacity: Optional[int] = None
    event_type: str = "personal"  # global, personal
    is_private: bool = True


class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    event_date: Optional[date] = None
    event_time: Optional[str] = None
    end_time: Optional[str] = None
    location: Optional[str] = None
    capacity: Optional[int] = None
    event_type: Optional[str] = None
    is_private: Optional[bool] = None


class EventOut(BaseModel):
    id: int
    church_id: int
    title: str
    description: Optional[str] = None
    event_date: date
    event_time: Optional[str] = None
    end_time: Optional[str] = None
    location: Optional[str] = None
    capacity: Optional[int] = None
    created_by: int
    event_type: str = "global"
    is_private: bool = False
    registration_count: Optional[int] = None
    is_registered: Optional[bool] = False

    model_config = {"from_attributes": True}


class EventRegistrationOut(BaseModel):
    id: int
    event_id: int
    user_id: int
    user_name: Optional[str] = None
    status: str

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Committee
# ---------------------------------------------------------------------------

class CommitteeCreate(BaseModel):
    name: str
    description: Optional[str] = None


class CommitteeUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class CommitteeOut(BaseModel):
    id: int
    church_id: int
    name: str
    description: Optional[str] = None
    member_count: Optional[int] = None

    model_config = {"from_attributes": True}


class CommitteeMemberAdd(BaseModel):
    user_id: int
    role_in_committee: Optional[str] = "member"


class CommitteeMemberOut(BaseModel):
    id: int
    user_id: int
    user_name: Optional[str] = None
    role_in_committee: str

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Feed
# ---------------------------------------------------------------------------

class FeedPostCreate(BaseModel):
    content: str


class FeedPostOut(BaseModel):
    id: int
    church_id: int
    user_id: int
    author_name: Optional[str] = None
    content: str
    like_count: int = 0
    comment_count: int = 0
    is_liked: bool = False
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


class FeedCommentCreate(BaseModel):
    content: str


class FeedCommentOut(BaseModel):
    id: int
    post_id: int
    user_id: int
    author_name: Optional[str] = None
    content: str
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Prayer
# ---------------------------------------------------------------------------

class PrayerCreate(BaseModel):
    title: str
    content: str


class PrayerOut(BaseModel):
    id: int
    church_id: int
    user_id: int
    author_name: Optional[str] = None
    title: str
    content: str
    is_answered: bool = False
    comment_count: int = 0
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


class PrayerCommentCreate(BaseModel):
    content: str


class PrayerCommentOut(BaseModel):
    id: int
    prayer_id: int
    user_id: int
    author_name: Optional[str] = None
    content: str
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Message
# ---------------------------------------------------------------------------

class MessageCreate(BaseModel):
    receiver_id: int
    content: str


class MessageOut(BaseModel):
    id: int
    sender_id: int
    receiver_id: int
    sender_name: Optional[str] = None
    receiver_name: Optional[str] = None
    content: str
    is_read: bool = False
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


class ConversationOut(BaseModel):
    user_id: int
    user_name: str
    last_message: str
    last_message_at: Optional[str] = None
    unread_count: int = 0


# ---------------------------------------------------------------------------
# Notification
# ---------------------------------------------------------------------------

NotificationType = str
NOTIF_ANNOUNCEMENT = "ANNOUNCEMENT"
NOTIF_BIRTHDAY = "BIRTHDAY"
NOTIF_DEATH = "DEATH"
NOTIF_EVENT = "EVENT"
NOTIF_MESSAGE = "MESSAGE"
NOTIF_FEED = "FEED"
NOTIF_PRAYER = "PRAYER"


class NotificationCreate(BaseModel):
    user_id: int
    church_id: Optional[int] = None
    type: NotificationType
    title: str
    message: Optional[str] = None
    reference_id: Optional[int] = None


class NotificationOut(BaseModel):
    id: int
    church_id: Optional[int] = None
    type: str
    title: str
    message: Optional[str] = None
    is_read: bool = False
    reference_id: Optional[int] = None
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Announcement
# ---------------------------------------------------------------------------

AnnouncementType = str
GLOBAL = "GLOBAL"
CHURCH = "CHURCH"
COMMITTEE = "COMMITTEE"

AnnouncementPriority = str
PRIORITY_NORMAL = "normal"
PRIORITY_IMPORTANT = "important"


class AnnouncementCreate(BaseModel):
    title: str
    content: str
    type: AnnouncementType = CHURCH
    priority: AnnouncementPriority = PRIORITY_NORMAL
    committee_id: Optional[int] = None
    is_pinned: bool = False
    expiry_date: Optional[datetime] = None

    @field_validator("type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        allowed = [GLOBAL, CHURCH, COMMITTEE]
        if v not in allowed:
            raise ValueError(f"type must be one of: {', '.join(allowed)}")
        return v

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, v: str) -> str:
        allowed = [PRIORITY_NORMAL, PRIORITY_IMPORTANT]
        if v not in allowed:
            raise ValueError(f"priority must be one of: {', '.join(allowed)}")
        return v


class AnnouncementUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    priority: Optional[AnnouncementPriority] = None
    is_pinned: Optional[bool] = None
    expiry_date: Optional[datetime] = None
    is_active: Optional[bool] = None


class AnnouncementOut(BaseModel):
    id: int
    church_id: Optional[int] = None
    committee_id: Optional[int] = None
    user_id: int
    author_name: Optional[str] = None
    title: str
    content: str
    type: str
    priority: str
    committee_name: Optional[str] = None
    is_pinned: bool = False
    expiry_date: Optional[str] = None
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Songs
# ---------------------------------------------------------------------------

class SongCreate(BaseModel):
    title: str
    lyrics: Optional[str] = None
    author: Optional[str] = None


class SongOut(BaseModel):
    id: int
    church_id: int
    title: str
    lyrics: Optional[str] = None
    author: Optional[str] = None

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Quiz
# ---------------------------------------------------------------------------

class QuizQuestionCreate(BaseModel):
    question: str
    option_a: str
    option_b: str
    option_c: Optional[str] = None
    option_d: Optional[str] = None
    correct_option: str


class QuizCreate(BaseModel):
    title: str
    questions: List[QuizQuestionCreate] = []


class QuizQuestionOut(BaseModel):
    id: int
    question: str
    option_a: str
    option_b: str
    option_c: Optional[str] = None
    option_d: Optional[str] = None
    correct_option: Optional[str] = None  # hidden in some contexts

    model_config = {"from_attributes": True}


class QuizOut(BaseModel):
    id: int
    church_id: int
    title: str
    question_count: int = 0
    questions: List[QuizQuestionOut] = []

    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# Reports
# ---------------------------------------------------------------------------

class ChurchReportOut(BaseModel):
    total_members: int = 0
    total_families: int = 0
    total_events: int = 0
    total_committees: int = 0
    total_posts: int = 0
    total_prayers: int = 0


# ---------------------------------------------------------------------------
# Pagination
# ---------------------------------------------------------------------------

class PaginationParams(BaseModel):
    page: int = 1
    per_page: int = 20


# ---------------------------------------------------------------------------
# Bible
# ---------------------------------------------------------------------------

class BibleBookOut(BaseModel):
    id: int
    book_number: int
    name: str
    malayalam_name: Optional[str] = None
    testament: str
    total_chapters: Optional[int] = None

    model_config = {"from_attributes": True}


class BibleVerseOut(BaseModel):
    id: int
    book_id: int
    chapter: int
    verse: int
    content: str

    model_config = {"from_attributes": True}


class BibleChapterOut(BaseModel):
    book_id: int
    book_name: str
    malayalam_name: Optional[str] = None
    testament: str
    chapter: int
    total_verses: int
    verses: List[BibleVerseOut] = []


class BibleSearchResultOut(BaseModel):
    id: int
    book_id: int
    book_name: str
    chapter: int
    verse: int
    content: str

    model_config = {"from_attributes": True}


class BibleRandomVerseOut(BaseModel):
    book_name: str
    malayalam_name: Optional[str] = None
    chapter: int
    verse: int
    content: str


# ---------------------------------------------------------------------------
# Donations
# ---------------------------------------------------------------------------

class DonationCategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None
    church_id: Optional[int] = None


class DonationCategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    church_id: Optional[int] = None


class DonationCategoryOut(BaseModel):
    id: UUID
    church_id: int
    name: str
    description: Optional[str] = None
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class DonationCreate(BaseModel):
    member_id: int
    category_id: str
    amount: float = Field(..., gt=0, le=999999999.99)
    payment_method: str = "cash"
    payment_status: str = "completed"
    transaction_id: Optional[str] = Field(None, max_length=200)
    notes: Optional[str] = Field(None, max_length=1000)
    church_id: Optional[int] = None


class DonationUpdate(BaseModel):
    category_id: Optional[str] = None
    amount: Optional[float] = Field(None, gt=0, le=999999999.99)
    payment_method: Optional[str] = None
    payment_status: Optional[str] = None
    transaction_id: Optional[str] = Field(None, max_length=200)
    notes: Optional[str] = Field(None, max_length=1000)
    church_id: Optional[int] = None


class DonationOut(BaseModel):
    id: str
    church_id: int
    member_id: int
    member_name: Optional[str] = None
    family_name: Optional[str] = None
    category_id: str
    category_name: Optional[str] = None
    amount: float
    payment_method: str
    payment_status: str
    transaction_id: Optional[str] = None
    notes: Optional[str] = None
    created_by: int
    creator_name: Optional[str] = None
    created_at: Optional[str] = None
    has_receipt: bool = False
    receipt_number: Optional[str] = None

    model_config = {"from_attributes": True}


class MyDonationOut(BaseModel):
    id: str
    category_name: str
    amount: float
    payment_method: str
    payment_status: str
    created_at: Optional[str] = None
    has_receipt: bool = False
    receipt_number: Optional[str] = None

    model_config = {"from_attributes": True}


class DonationReceiptOut(BaseModel):
    id: str
    donation_id: str
    receipt_number: str
    file_url: Optional[str] = None
    created_at: Optional[str] = None

    model_config = {"from_attributes": True}


class DonationStatsOut(BaseModel):
    total_donations: int = 0
    total_amount: float = 0
    this_month: int = 0
    this_month_amount: float = 0
