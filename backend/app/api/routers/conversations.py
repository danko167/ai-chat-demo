from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_client_id
from app.schemas.conversation import ConversationOut, ConversationCreateIn, ConversationUpdateIn
from app.schemas.message import MessageOut
from app.schemas.common import OkResponse
from app.services import conversations_service, messages_service

router = APIRouter()


@router.get("", response_model=list[ConversationOut])
def get_conversations(
    db: Session = Depends(get_db),
    client_id: str = Depends(get_client_id),
):
    return conversations_service.list_conversations(db, client_id)


@router.post("", response_model=ConversationOut)
def post_conversation(
    payload: ConversationCreateIn,
    db: Session = Depends(get_db),
    client_id: str = Depends(get_client_id),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
):
    return conversations_service.create_conversation(db, client_id, payload.title, idempotency_key)


@router.get("/{conversation_id}", response_model=ConversationOut)
def get_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    client_id: str = Depends(get_client_id),
):
    return conversations_service.get_conversation_or_404(db, client_id, conversation_id)


@router.delete("/{conversation_id}", response_model=OkResponse)
def delete_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    client_id: str = Depends(get_client_id),
):
    conversations_service.delete_conversation(db, client_id, conversation_id)
    return OkResponse(ok=True)


@router.get("/{conversation_id}/messages", response_model=list[MessageOut])
def get_messages(
    conversation_id: str,
    db: Session = Depends(get_db),
    client_id: str = Depends(get_client_id),
):
    return messages_service.list_messages(db, client_id, conversation_id)


@router.put("/{conversation_id}", response_model=ConversationOut)
def put_conversation(
    conversation_id: str,
    payload: ConversationUpdateIn,
    db: Session = Depends(get_db),
    client_id: str = Depends(get_client_id),
):
    return conversations_service.rename_conversation(db, client_id, conversation_id, payload.title)