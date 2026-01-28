from pydantic import BaseModel, Field
from datetime import datetime

class ConversationOut(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ConversationCreateIn(BaseModel):
    title: str | None = Field(default=None, max_length=200)

class ConversationUpdateIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)