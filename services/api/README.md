# Findora API

FastAPI service with PostgreSQL persistence (SQLite is used as a convenient local fallback when `DATABASE_URL` is unset).

## Run locally

```bash
cd services/api
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The local fallback creates `findora.db` in the current working directory and stores uploads in `uploads/` (override with `UPLOAD_DIR`). For the full stack, run from the repository root:

```bash
cp .env.example .env
docker compose up --build
```

## Endpoints

- `GET /health` — service health
- `GET /api/v1/reports` — list open reports; supports `report_type`, `category`, `q`, `limit`, and `offset`
- `POST /api/v1/reports` — create a lost or found report; accepts an optional `image_url`
- `GET /api/v1/reports/{id}` — fetch a report
- `POST /api/v1/uploads` — upload a JPEG, PNG, or WebP image as multipart field `file`; returns a relative `url`
- `GET /uploads/{filename}` — serve a processed image
- `GET /docs` — interactive API documentation

Uploads are limited to 5 MB and 20 megapixels. The API validates the actual image content, decodes and re-encodes it as JPEG, strips embedded metadata, and generates a random filename. Docker Compose persists files in the `findora_uploads` volume.

Example report request:

```json
{
  "report_type": "lost",
  "title": "Blue water bottle",
  "description": "Blue insulated bottle with a silver lid.",
  "category": "Accessories",
  "event_date": "2026-12-17",
  "location_label": "University library",
  "image_url": "/uploads/generated-image.jpg"
}
```

## Tests

From `services/api`, run `pytest`.

## Current boundaries

This MVP now supports basic image uploads, but it does not authenticate reporters, process claims, moderate uploads, or perform AI visual matching. Public location is a user-entered broad label; do not submit private addresses or sensitive ownership evidence. Local disk storage is suitable for development only; use private object storage and a reviewed upload pipeline before production. Table creation currently uses SQLAlchemy `create_all`; introduce Alembic migrations before production.
