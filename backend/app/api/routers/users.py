from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.common import OkResponse
from app.schemas.user import UserOut, UserCreateIn, UserUpdateIn
from app.services import users_service

router = APIRouter()

@router.get("", response_model=list[UserOut])
def get_demo_users(db: Session = Depends(get_db)):
    return users_service.list_users(db)

@router.post("", response_model=UserOut)
def post_demo_user(payload: UserCreateIn, db: Session = Depends(get_db)):
    return users_service.create_user(db, payload.label, payload.idempotency_key)

@router.put("/{client_id}", response_model=UserOut)
def put_demo_user(client_id: str, payload: UserUpdateIn, db: Session = Depends(get_db)):
    return users_service.rename_user(db, client_id, payload.label)

@router.delete("/{client_id}", response_model=OkResponse)
def delete_demo_user(client_id: str, db: Session = Depends(get_db)):
    users_service.delete_user(db, client_id)
    return OkResponse(ok=True)
