from openai import OpenAI
from app.core.config import settings as app_settings

_client: OpenAI | None = None

def get_openai_client() -> OpenAI:
    global _client
    if _client is not None:
        return _client

    if not app_settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY is not set.")

    kwargs = {"api_key": app_settings.openai_api_key}

    # Only set base_url if present
    if app_settings.openai_base_url:
        kwargs["base_url"] = app_settings.openai_base_url

    _client = OpenAI(**kwargs)
    return _client
