from pydantic import BaseModel, ConfigDict

class SettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    model: str
    system_prompt: str

class SettingsUpdateIn(BaseModel):
    model: str
    system_prompt: str
