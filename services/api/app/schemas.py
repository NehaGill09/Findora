from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ReportCreate(BaseModel):
    report_type: Literal["lost", "found"]
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=10, max_length=3000)
    category: str = Field(min_length=2, max_length=60)
    event_date: date
    location_label: str = Field(min_length=2, max_length=160)
    image_url: str | None = Field(default=None, max_length=500)

    @field_validator("title", "description", "category", "location_label")
    @classmethod
    def trim_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field cannot be blank")
        return cleaned


class ReportRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    report_type: Literal["lost", "found"]
    title: str
    description: str
    category: str
    event_date: date
    location_label: str
    status: str
    image_url: str | None
    created_at: datetime
