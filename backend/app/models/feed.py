from sqlalchemy import Column, Integer, ForeignKey, DateTime, Text, String, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class FeedPost(Base):
    __tablename__ = "feed_posts"

    id = Column(Integer, primary_key=True, index=True)
    church_id = Column(Integer, ForeignKey("churches.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    author = relationship("User", back_populates="feed_posts")
    church = relationship("Church", back_populates="feed_posts")
    attachments = relationship("FeedAttachment", back_populates="post", cascade="all, delete-orphan")
    comments = relationship("FeedComment", back_populates="post", cascade="all, delete-orphan")
    likes = relationship("FeedLike", back_populates="post", cascade="all, delete-orphan")


class FeedAttachment(Base):
    __tablename__ = "feed_attachments"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("feed_posts.id", ondelete="CASCADE"), nullable=False, index=True)
    file_url = Column(String(500), nullable=False)
    file_type = Column(String(20), nullable=False)  # image, video
    file_name = Column(String(255))
    file_size = Column(Integer)  # in bytes
    mime_type = Column(String(100))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    post = relationship("FeedPost", back_populates="attachments")


class FeedComment(Base):
    __tablename__ = "feed_comments"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("feed_posts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    post = relationship("FeedPost", back_populates="comments")
    author = relationship("User")


class FeedLike(Base):
    __tablename__ = "feed_likes"
    __table_args__ = (
        UniqueConstraint("post_id", "user_id", name="uq_feed_like"),
    )

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("feed_posts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    post = relationship("FeedPost", back_populates="likes")
    user = relationship("User")
