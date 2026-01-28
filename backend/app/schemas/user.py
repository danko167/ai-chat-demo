from pydantic import BaseModel, Field
from datetime import datetime


class UserOut(BaseModel):
    client_id: str
    label: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class UserCreateIn(BaseModel):
    label: str | None = Field(default=None, max_length=200)
    idempotency_key: str | None = Field(default=None, max_length=64)

class UserUpdateIn(BaseModel):
    label: str = Field(min_length=1, max_length=200)
