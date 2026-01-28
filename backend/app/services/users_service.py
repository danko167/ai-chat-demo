from datetime import datetime, timezone
from sqlite3 import IntegrityError
from sqlalchemy import select
from sqlalchemy.orm import Session
from fastapi import HTTPException
import uuid

from app.models.user import User
from app.services import conversations_service  # reuse your wipe logic if you have it


def list_users(db: Session) -> list[User]:
    stmt = select(User).order_by(User.created_at.desc())
    return list(db.scalars(stmt).all())


def get_user_or_404(db: Session, client_id: str) -> User:
    u = db.get(User, client_id)
    if not u:
        raise HTTPException(status_code=404, detail="Demo user not found.")
    return u

def create_user(db: Session, label: str | None, idempotency_key: str | None = None) -> User:
    if idempotency_key:
        stmt = select(User).where(User.idempotency_key == idempotency_key)
        existing = db.scalars(stmt).first()
        if existing:
            return existing

    now = datetime.now(timezone.utc)
    u = User(
        client_id=str(uuid.uuid4()),
        label=(label or "New user").strip()[:200],
        idempotency_key=idempotency_key,
        created_at=now,
        updated_at=now,
    )

    db.add(u)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if not idempotency_key:
            raise
        stmt = select(User).where(User.idempotency_key == idempotency_key)
        existing = db.scalars(stmt).first()
        if existing:
            return existing
        raise

    db.refresh(u)
    return u


def rename_user(db: Session, client_id: str, label: str) -> User:
    u = get_user_or_404(db, client_id)
    u.label = label.strip()[:200]
    u.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(u)
    return u


def delete_user(db: Session, client_id: str) -> None:
    # wipe user data (conversations/messages) then delete the user record
    conversations_service.delete_all_conversations_for_client(db, client_id)

    u = db.get(User, client_id)
    if u:
        db.delete(u)
        db.commit()
