from datetime import date
from io import BytesIO

from PIL import Image
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from services.api.app.database import Base, get_db
from services.api.app import main as main_module
from services.api.app.main import app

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


def report_payload(report_type="lost", title="Blue water bottle", image_url=None):
    return {
        "report_type": report_type,
        "title": title,
        "description": "A blue insulated bottle with a silver lid.",
        "category": "Accessories",
        "event_date": date.today().isoformat(),
        "location_label": "University library",
        "image_url": image_url,
    }


def test_create_and_list_report():
    response = client.post("/api/v1/reports", json=report_payload())
    assert response.status_code == 201
    created = response.json()
    assert created["title"] == "Blue water bottle"
    assert created["status"] == "open"

    listed = client.get("/api/v1/reports", params={"report_type": "lost"})
    assert listed.status_code == 200
    assert len(listed.json()) == 1
    assert listed.json()[0]["id"] == created["id"]


def test_rejects_invalid_report_type():
    payload = report_payload()
    payload["report_type"] = "maybe"
    response = client.post("/api/v1/reports", json=payload)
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


def test_visual_matches_rank_opposite_report_types(tmp_path, monkeypatch):
    monkeypatch.setattr(main_module, "UPLOAD_DIR", tmp_path)
    (tmp_path / "lost.jpg").write_bytes(b"mock image")
    (tmp_path / "found.jpg").write_bytes(b"mock image")
    (tmp_path / "other.jpg").write_bytes(b"mock image")

    def fake_embed(path):
        if path.name == "other.jpg":
            return [0.0, 1.0, 0.0]
        return [1.0, 0.0, 0.0]

    monkeypatch.setattr(main_module, "embed_image", fake_embed)
    lost = client.post(
        "/api/v1/reports",
        json=report_payload("lost", "Blue water bottle", "/uploads/lost.jpg"),
    ).json()
    client.post(
        "/api/v1/reports",
        json=report_payload("found", "Blue bottle found", "/uploads/found.jpg"),
    )
    client.post(
        "/api/v1/reports",
        json=report_payload("found", "Different item", "/uploads/other.jpg"),
    )

    response = client.get(f"/api/v1/reports/{lost['id']}/matches")
    assert response.status_code == 200
    matches = response.json()
    assert len(matches) == 2
    assert matches[0]["title"] == "Blue bottle found"
    assert matches[0]["score"] > matches[1]["score"]
    assert matches[0]["category_match"] is True
    assert matches[0]["image_similarity"] == 100.0


def test_visual_matches_require_a_photo():
    response = client.post(
        "/api/v1/reports",
        json=report_payload("lost", "No photo report"),
    )
    report_id = response.json()["id"]
    matches = client.get(f"/api/v1/reports/{report_id}/matches")
    assert matches.status_code == 422
