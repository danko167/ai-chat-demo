import os
from typing import ClassVar
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()  # loads .env into process environment

class Settings(BaseModel):
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./app.db")
    cors_origins: str = os.getenv("CORS_ORIGINS", "http://localhost:5173")
    default_model: str = os.getenv("DEFAULT_MODEL", "gpt-5-nano")
    DEFAULT_PROMPT: ClassVar[str] = "You are a helpful assistant."

    # NEW:
    openai_api_key: str | None = os.getenv("OPENAI_API_KEY")
    openai_base_url: str | None = os.getenv("OPENAI_BASE_URL")  # optional

    @property
    def cors_origins_list(self) -> list[str]:
        # comma-separated allowed
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

settings = Settings()
