import io
import os
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from . import models
from .database import Base, engine, get_db
from .schemas import ReportCreate, ReportRead


class Settings(BaseSettings):
    app_name: str = "Findora API"
    api_cors_origins: str = "http://localhost:3000"
    upload_dir: str = "uploads"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
UPLOAD_DIR = Path(settings.upload_dir)
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 20_000_000


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Lightweight bootstrap for the MVP. Replace with Alembic migrations before production.
    Base.metadata.create_all(bind=engine)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.3.0",
    description="API for the Findora lost-and-found network",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.api_cors_origins.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR), check_dir=False), name="uploads")


@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "service": "findora-api"}


@app.get("/api/v1", tags=["system"])
def api_root():
    return {"name": "Findora API", "version": "0.3.0", "status": "early-development"}


@app.post("/api/v1/uploads", tags=["uploads"])
async def upload_image(file: UploadFile = File(...)):
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    await file.close()
    if not raw:
        raise HTTPException(status_code=400, detail="Choose an image to upload")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image must be 5 MB or smaller")

    try:
        with Image.open(io.BytesIO(raw)) as probe:
            if probe.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(status_code=415, detail="Only JPEG, PNG, and WebP images are supported")
            if probe.width * probe.height > MAX_IMAGE_PIXELS:
                raise HTTPException(status_code=413, detail="Image dimensions are too large")
            probe.verify()
        with Image.open(io.BytesIO(raw)) as source:
            source.load()
            image = source.convert("RGB")
            image.thumbnail((2048, 2048))
            filename = f"{uuid.uuid4().hex}.jpg"
            UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
            image.save(UPLOAD_DIR / filename, format="JPEG", quality=88, optimize=True)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid supported image") from None

    return {"url": f"/uploads/{filename}", "content_type": "image/jpeg"}


@app.post(
    "/api/v1/reports",
    response_model=ReportRead,
    status_code=status.HTTP_201_CREATED,
    tags=["reports"],
)
def create_report(payload: ReportCreate, db: Session = Depends(get_db)):
    report = models.Report(**payload.model_dump(mode="json"))
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@app.get("/api/v1/reports", response_model=list[ReportRead], tags=["reports"])
def list_reports(
    report_type: str | None = Query(default=None, pattern="^(lost|found)$"),
    category: str | None = Query(default=None, min_length=2, max_length=60),
    q: str | None = Query(default=None, min_length=1, max_length=120),
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    statement = select(models.Report).where(models.Report.status == "open")
    if report_type:
        statement = statement.where(models.Report.report_type == report_type)
    if category:
        statement = statement.where(models.Report.category.ilike(f"%{category.strip()}%"))
    if q:
        term = f"%{q.strip()}%"
        statement = statement.where(
            or_(
                models.Report.title.ilike(term),
                models.Report.description.ilike(term),
                models.Report.location_label.ilike(term),
                models.Report.category.ilike(term),
            )
        )
    statement = statement.order_by(models.Report.created_at.desc()).offset(offset).limit(limit)
    return list(db.scalars(statement).all())


@app.get("/api/v1/reports/{report_id}", response_model=ReportRead, tags=["reports"])
def get_report(report_id: int, db: Session = Depends(get_db)):
    report = db.get(models.Report, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return report
