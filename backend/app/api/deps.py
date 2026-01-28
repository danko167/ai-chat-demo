from fastapi import Header, HTTPException
from app.db.session import SessionLocal


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_client_id(x_client_id: str | None = Header(default=None, alias="X-Client-Id")) -> str:
    if not x_client_id or not x_client_id.strip():
        raise HTTPException(status_code=400, detail="Missing X-Client-Id header.")
    # Demo sanity check; avoid absurdly long values
    cid = x_client_id.strip()
    if len(cid) > 128:
        raise HTTPException(status_code=400, detail="X-Client-Id too long.")
    return cid
