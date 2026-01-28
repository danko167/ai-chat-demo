from fastapi import APIRouter
from app.schemas.common import OkResponse

router = APIRouter()

@router.get("/health", response_model=OkResponse)
def health():
    return OkResponse(ok=True)
