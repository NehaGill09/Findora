# Findora API

FastAPI service with PostgreSQL persistence (SQLite is used as a convenient local fallback when DATABASE_URL is unset).

## Run locally

    cd services/api
    python -m venv .venv
    . .venv/bin/activate
    pip install -r requirements.txt
    uvicorn app.main:app --reload --port 8000

For the full stack, run from the repository root:

    cp .env.example .env
    docker compose up --build

## Endpoints

- GET /health — service health
- GET /api/v1/reports — list open reports; supports report_type, category, q, limit, and offset
- POST /api/v1/reports — create a lost or found report; accepts optional image_url
- GET /api/v1/reports/{id} — fetch a report
- GET /api/v1/reports/{id}/matches — rank open reports of the opposite type using CLIP image embeddings and supporting report signals
- POST /api/v1/uploads — upload a JPEG, PNG, or WebP image as multipart field file
- GET /uploads/{filename} — serve a processed image
- GET /docs — interactive API documentation

Uploads are limited to 5 MB and 20 megapixels. The API validates actual image content, decodes and re-encodes it as JPEG, strips embedded metadata, and generates a random filename. Docker Compose persists files in the findora_uploads volume.

## Visual matching

Findora uses OpenAI's public openai/clip-vit-base-patch32 image encoder through Hugging Face Transformers. When the matches endpoint is first used, the API downloads model weights and caches normalized image embeddings for reports in the report_embeddings table. The initial request can be slow and requires internet access from the API container. Subsequent matching requests reuse stored embeddings.

The ranking combines image cosine similarity (88%), category agreement (7%), title/description token overlap (3%), and exact location-label agreement (2%). These are ranking weights, not calibrated probabilities. Only reports with photos can be compared; only open reports of the opposite lost/found type are returned. Reports without photos are skipped.

Example request: GET /api/v1/reports/42/matches?limit=10

The endpoint returns candidate report IDs, titles, photos, an overall ranking score, image similarity, and supporting category, keyword, and location signals.

## Tests

From services/api, run pytest. The matching route test stubs the encoder so CI does not download model weights.

## Current boundaries

This is an early MVP, not a production trust or safety system. It does not authenticate reporters, moderate uploads, process claims, or send notifications. Similarity is not proof of ownership; verify privately before returning an item. Public location is a user-entered broad label; do not submit private addresses or sensitive ownership evidence. Local disk storage is suitable for development only; use private object storage and a reviewed upload pipeline before production. Table creation currently uses SQLAlchemy create_all; introduce Alembic migrations before production.
