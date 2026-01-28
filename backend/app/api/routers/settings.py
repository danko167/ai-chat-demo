from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.settings import SettingsOut, SettingsUpdateIn
from app.services.settings_service import get_settings, update_settings

router = APIRouter()

@router.get("", response_model=SettingsOut)
def read_settings(db: Session = Depends(get_db)):
    return get_settings(db)

@router.put("", response_model=SettingsOut)
def write_settings(payload: SettingsUpdateIn, db: Session = Depends(get_db)):
    return update_settings(db, payload.model, payload.system_prompt)
