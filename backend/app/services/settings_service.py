from sqlalchemy.orm import Session

from app.core.config import settings as app_config
from app.models.settings import AppSettings


def get_settings(db: Session) -> AppSettings:
    row = db.get(AppSettings, 1)
    if not row:
        row = AppSettings(
            id=1,
            model=app_config.default_model,
            system_prompt=app_config.DEFAULT_PROMPT,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def update_settings(db: Session, model: str, system_prompt: str) -> AppSettings:
    row = get_settings(db)
    row.model = model
    row.system_prompt = system_prompt
    db.commit()
    db.refresh(row)
    return row
