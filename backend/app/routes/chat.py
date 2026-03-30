"""Messaging routes — 1-to-1 messages."""

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, func, case
from typing import Dict, List

from app.dependencies import get_db
from app.core.security import get_current_user
from app.core.permissions import require_church_membership
from app.models.user import User
from app.models.message import Message
from app.models.notification import Notification
from app.schemas.schemas import MessageCreate
from app.core.security import decode_token

router = APIRouter(prefix="/api/chat", tags=["Chat"])

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, user_id: int):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)

    def disconnect(self, websocket: WebSocket, user_id: int):
        if user_id in self.active_connections:
            if websocket in self.active_connections[user_id]:
                self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def send_personal_message(self, message: dict, user_id: int):
        if user_id in self.active_connections:
            for connection in self.active_connections[user_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    pass

manager = ConnectionManager()

@router.websocket("/{church_id}/ws")
async def websocket_endpoint(church_id: int, websocket: WebSocket, token: str = Query(...)):
    payload = decode_token(token)
    if not payload or "user_id" not in payload:
        await websocket.close(code=1008)
        return
    user_id = payload["user_id"]
    await manager.connect(websocket, user_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, user_id)


@router.get("/{church_id}/conversations")
def list_conversations(
    church_id: int,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """List all conversations (distinct users) with last message and unread count."""
    from sqlalchemy import desc, literal_column

    # Subquery: get the other user id and the max message id (latest message) per conversation
    other_user_id = case(
        (Message.sender_id == user.id, Message.receiver_id),
        else_=Message.sender_id,
    ).label("other_user_id")

    latest_msg_subq = (
        db.query(
            other_user_id,
            func.max(Message.id).label("max_id"),
        )
        .filter(
            Message.church_id == church_id,
            or_(Message.sender_id == user.id, Message.receiver_id == user.id),
        )
        .group_by(literal_column("other_user_id"))
        .subquery()
    )

    # Join back to get full message data + unread counts
    conversations = (
        db.query(
            User.id.label("user_id"),
            User.name.label("user_name"),
            Message.content,
            Message.created_at,
        )
        .join(latest_msg_subq, User.id == latest_msg_subq.c.other_user_id)
        .join(Message, Message.id == latest_msg_subq.c.max_id)
        .order_by(desc(Message.created_at))
        .all()
    )

    # Get unread counts in a single query
    unread_counts = dict(
        db.query(Message.sender_id, func.count(Message.id))
        .filter(
            Message.church_id == church_id,
            Message.receiver_id == user.id,
            Message.is_read == False,  # noqa: E712
        )
        .group_by(Message.sender_id)
        .all()
    )

    return [
        {
            "user_id": c.user_id,
            "user_name": c.user_name,
            "last_message": c.content[:100] if c.content else "",
            "last_message_at": c.created_at.isoformat() if c.created_at else None,
            "unread_count": unread_counts.get(c.user_id, 0),
        }
        for c in conversations
    ]


@router.get("/{church_id}/thread/{other_user_id}")
def get_thread(
    church_id: int,
    other_user_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=100),
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    """Get message thread between current user and another user."""
    query = (
        db.query(Message)
        .filter(
            Message.church_id == church_id,
            or_(
                and_(Message.sender_id == user.id, Message.receiver_id == other_user_id),
                and_(Message.sender_id == other_user_id, Message.receiver_id == user.id),
            ),
        )
        .order_by(Message.created_at.asc())
    )
    total = query.count()
    messages = query.offset((page - 1) * per_page).limit(per_page).all()

    # Mark as read
    db.query(Message).filter(
        Message.church_id == church_id,
        Message.sender_id == other_user_id,
        Message.receiver_id == user.id,
        Message.is_read == False,  # noqa: E712
    ).update({"is_read": True})
    db.commit()

    return {
        "items": [
            {
                "id": m.id, "sender_id": m.sender_id, "receiver_id": m.receiver_id,
                "content": m.content, "is_read": m.is_read,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in messages
        ],
        "total": total,
        "page": page,
        "per_page": per_page,
    }


@router.post("/{church_id}")
async def send_message(
    church_id: int,
    data: MessageCreate,
    user: User = Depends(require_church_membership()),
    db: Session = Depends(get_db),
):
    msg = Message(
        sender_id=user.id,
        receiver_id=data.receiver_id,
        church_id=church_id,
        content=data.content,
    )
    db.add(msg)

    # Notify receiver
    notif = Notification(
        user_id=data.receiver_id,
        church_id=church_id,
        type="message",
        title="New message",
        message=f"{user.name}: {data.content[:50]}",
        reference_id=user.id,
    )
    db.add(notif)

    db.commit()
    db.refresh(msg)
    
    msg_dict = {
        "id": msg.id, "content": msg.content,
        "sender_id": msg.sender_id, "receiver_id": msg.receiver_id,
        "created_at": msg.created_at.isoformat() if msg.created_at else None,
    }
    
    # Broadcast to receiver and sender instantly via WS
    await manager.send_personal_message({"type": "new_message", "message": msg_dict}, data.receiver_id)
    await manager.send_personal_message({"type": "new_message", "message": msg_dict}, user.id)

    return msg_dict
