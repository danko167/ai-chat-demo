from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.session import engine
from app.db.base import Base

from app.api.routers.health import router as health_router
from app.api.routers.conversations import router as conversations_router
from app.api.routers.users import router as users_router
from app.api.routers.settings import router as settings_router
from app.api.routers.ws_chat import router as ws_chat_router



def create_app() -> FastAPI:
    app = FastAPI(title="Chat Demo API", version="0.1.0")

    # Create tables (demo-friendly). For production, use Alembic migrations.
    Base.metadata.create_all(bind=engine)

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["*"],
    )

    # Routers
    app.include_router(health_router, tags=["health"])
    app.include_router(users_router, prefix="/users", tags=["users"])
    app.include_router(conversations_router, prefix="/conversations", tags=["conversations"])
    app.include_router(settings_router, prefix="/settings", tags=["settings"])
    app.include_router(ws_chat_router)

    return app


app = create_app()
