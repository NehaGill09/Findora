from datetime import date

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app import main as main_module\nfrom app.main import app

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def override_get_db():
    Base.metadata.create_all(bind=engine)
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


def test_create_and_list_report():
    response = client.post(
        "/api/v1/reports",
        json={
            "report_type": "lost",
            "title": "Blue water bottle",
            "description": "A blue insulated bottle with a silver lid.",
            "category": "Accessories",
            "event_date": date.today().isoformat(),
            "location_label": "University library",
        },
    )
    assert response.status_code == 201
    created = response.json()
    assert created["title"] == "Blue water bottle"
    assert created["status"] == "open"

    listed = client.get("/api/v1/reports", params={"report_type": "lost"})
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["id"] == created["id"]


def test_rejects_invalid_report_type():
    response = client.post(
        "/api/v1/reports",
        json={
            "report_type": "maybe",
            "title": "A wallet",
            "description": "A brown leather wallet.",
            "category": "Personal items",
            "event_date": date.today().isoformat(),
            "location_label": "Main station",
        },
    )
    assert response.status_code == 422



def test_upload_image_sanitizes_and_serves_file(tmp_path, monkeypatch):
    monkeypatch.setattr(main_module, "UPLOAD_DIR", tmp_path)
    uploads_mount = next(route for route in app.routes if getattr(route, "name", None) == "uploads")
    monkeypatch.setattr(uploads_mount.app, "directory", str(tmp_path))
    monkeypatch.setattr(uploads_mount.app, "all_directories", [str(tmp_path)])
    image = Image.new("RGB", (32, 24), color=(30, 120, 80))
    buffer = BytesIO()
    image.save(buffer, format="PNG")

    uploaded = client.post(
        "/api/v1/uploads",
        files={"file": ("item.png", buffer.getvalue(), "image/png")},
    )

    assert uploaded.status_code == 200
    image_url = uploaded.json()["url"]
    assert image_url.startswith("/uploads/")
    served = client.get(image_url)
    assert served.status_code == 200
    assert served.headers["content-type"] == "image/jpeg"


def test_upload_rejects_non_image(tmp_path, monkeypatch):
    monkeypatch.setattr(main_module, "UPLOAD_DIR", tmp_path)
    response = client.post(
        "/api/v1/uploads",
        files={"file": ("notes.txt", b"not an image", "text/plain")},
    )
    assert response.status_code == 400
