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

The local fallback creates `findora.db` in the current working directory. For the full stack, run from the repository root:

```bash
cp .env.example .env
docker compose up --build
```

## Endpoints

- `GET /health` — service health
- `GET /api/v1/reports` — list open reports; supports `report_type`, `category`, `q`, `limit`, and `offset`
- `POST /api/v1/reports` — create a lost or found report
- `GET /api/v1/reports/{id}` — fetch a report
- `GET /docs` — interactive API documentation

Example request:

```json
{
  "report_type": "lost",
  "title": "Blue water bottle",
  "description": "Blue insulated bottle with a silver lid.",
  "category": "Accessories",
  "event_date": "2026-12-17",
  "location_label": "University library"
}
```

## Tests

From `services/api`, run `pytest`.

## Current boundaries

This MVP stores report text and a future-facing optional image URL. It does not upload image files, authenticate reporters, process claims, or perform AI visual matching. Public location is a user-entered broad label; do not submit private addresses or sensitive ownership evidence. Table creation currently uses SQLAlchemy `create_all`; introduce Alembic migrations before production.
