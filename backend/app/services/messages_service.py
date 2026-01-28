from datetime import datetime, timezone
from sqlalchemy import select, asc, desc
from sqlalchemy.orm import Session
from fastapi import HTTPException
import uuid

from app.models.message import Message
from app.services.conversations_service import get_conversation_or_404
from app.services.settings_service import get_settings
from app.services.llm_service import get_openai_client


def list_messages(db: Session, client_id: str, conversation_id: str) -> list[Message]:
    _ = get_conversation_or_404(db, client_id, conversation_id)
    stmt = (
        select(Message)
        .where(
            Message.client_id == client_id,
            Message.conversation_id == conversation_id,
        )
        .order_by(asc(Message.created_at))
    )
    return list(db.scalars(stmt).all())


def create_message(db: Session, client_id: str, conversation_id: str, role: str, content: str) -> Message:
    conv = get_conversation_or_404(db, client_id, conversation_id)

    msg = Message(
        id=str(uuid.uuid4()),
        client_id=client_id,
        conversation_id=conversation_id,
        role=role,
        content=content,
    )
    db.add(msg)

    conv.updated_at = datetime.now(timezone.utc)
    db.add(conv)

    db.commit()
    db.refresh(msg)
    return msg

def get_recent_messages(
    db: Session,
    client_id: str,
    conversation_id: str,
    limit: int = 20,
) -> list[Message]:
    # ensure ownership
    _ = get_conversation_or_404(db, client_id, conversation_id)

    # fetch newest first, then reverse to chronological
    stmt = (
        select(Message)
        .where(
            Message.client_id == client_id,
            Message.conversation_id == conversation_id,
        )
        .order_by(desc(Message.created_at))
        .limit(limit)
    )
    rows = list(db.scalars(stmt).all())
    return list(reversed(rows))

def to_openai_input(system_prompt: str, history: list[Message]) -> list[dict]:
    items: list[dict] = [{"role": "system", "content": system_prompt}]

    for m in history:
        # Only pass roles OpenAI understands
        if m.role not in ("user", "assistant", "system"):
            continue
        # If you already use system_prompt, you probably *don’t* want stored "system" messages too
        if m.role == "system":
            continue

        items.append({"role": m.role, "content": m.content})

    return items
