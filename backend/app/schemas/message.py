from pydantic import BaseModel, Field
from datetime import datetime
from typing import Literal

Role = Literal["user", "assistant", "system"]

class MessageOut(BaseModel):
    id: str
    role: Role
    content: str
    created_at: datetime

    class Config:
        from_attributes = True