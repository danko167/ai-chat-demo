from datetime import datetime, timezone
from sqlalchemy import select, desc
from sqlalchemy.orm import Session
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
import uuid

from app.models.conversation import Conversation


def list_conversations(db: Session, client_id: str) -> list[Conversation]:
    stmt = (
        select(Conversation)
        .where(Conversation.client_id == client_id)
        .order_by(desc(Conversation.updated_at))
    )
    return list(db.scalars(stmt).all())


def create_conversation(
    db: Session,
    client_id: str,
    title: str | None,
    idempotency_key: str | None = None,
) -> Conversation:
    # If key provided and we already created one for it, return it
    if idempotency_key:
        stmt = select(Conversation).where(
            Conversation.client_id == client_id,
            Conversation.idempotency_key == idempotency_key,
        )
        existing = db.scalars(stmt).first()
        if existing:
            return existing

    conv = Conversation(
        id=str(uuid.uuid4()),
        client_id=client_id,
        title=(title or "New chat").strip()[:200],
        idempotency_key=idempotency_key,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    db.add(conv)

    # Handle rare race: if two requests with same key arrive at the same time,
    # one insert will win, the other will violate the unique index.
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if not idempotency_key:
            # without key, this is a genuine integrity issue
            raise

        stmt = select(Conversation).where(
            Conversation.client_id == client_id,
            Conversation.idempotency_key == idempotency_key,
        )
        existing = db.scalars(stmt).first()
        if existing:
            return existing
        raise

    db.refresh(conv)
    return conv


def get_conversation_or_404(db: Session, client_id: str, conversation_id: str) -> Conversation:
    stmt = select(Conversation).where(
        Conversation.id == conversation_id,
        Conversation.client_id == client_id,
    )
    conv = db.scalars(stmt).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return conv


def delete_conversation(db: Session, client_id: str, conversation_id: str) -> None:
    conv = get_conversation_or_404(db, client_id, conversation_id)
    db.delete(conv)
    db.commit()


def rename_conversation(db: Session, client_id: str, conversation_id: str, title: str) -> Conversation:
    conv = get_conversation_or_404(db, client_id, conversation_id)
    conv.title = title.strip()[:200]
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(conv)
    return conv

def delete_all_conversations_for_client(db: Session, client_id: str) -> None:
    stmt = select(Conversation).where(Conversation.client_id == client_id)
    convs = list(db.scalars(stmt).all())
    for c in convs:
        db.delete(c)
    db.commit()
