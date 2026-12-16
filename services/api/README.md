# Findora API

FastAPI service.

- Install: `python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`
- Run: `uvicorn app.main:app --reload --port 8000`
- Health: `GET /health`
- Interactive docs: `/docs`

The initial API exposes health and service metadata. Report persistence, authentication, image storage, and matching endpoints are planned next.
