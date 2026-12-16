from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from . import models
from .database import Base, engine, get_db
from .schemas import ReportCreate, ReportRead


class Settings(BaseSettings):
    app_name: str = "Findora API"
    api_cors_origins: str = "http://localhost:3000"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Lightweight bootstrap for the MVP. Replace with Alembic migrations before production.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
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


@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "service": "findora-api"}


@app.get("/api/v1", tags=["system"])
def api_root():
    return {"name": "Findora API", "version": "0.2.0", "status": "early-development"}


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
