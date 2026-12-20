# Findora

**Find what was lost. Reunite what matters.**

Findora is an AI-assisted lost-and-found platform. People can report lost or found belongings, discover potential matches, and coordinate safe returns without exposing sensitive ownership details.

## Project status

Early development — persistent reports, photo uploads, and the first CLIP-based visual matching flow are implemented.

## MVP features

- Report lost and found items with descriptions, category, date, and approximate location.
- Upload optional JPEG, PNG, or WebP item photos (5 MB limit); uploads are re-encoded to remove embedded metadata.
- Browse and search public reports.
- Rank opposite-type reports using CLIP image embeddings, category agreement, title/description overlap, and location-label agreement.
- Show match explanations in report details.

A visual match is a lead, not proof of ownership. Use private verification before returning an item.

## Architecture

- Web: Next.js App Router, TypeScript, Tailwind CSS.
- API: FastAPI, Pydantic, SQLAlchemy.
- Visual model: OpenAI CLIP ViT-B/32 via Hugging Face Transformers and PyTorch.
- Database: PostgreSQL; embeddings are stored as JSON text for the initial MVP.
- Local development: Docker Compose.

## Quick start

1. Copy .env.example to .env.
2. Run docker compose up --build.
3. Open the web app at http://localhost:3000 and API docs at http://localhost:8000/docs.

The CLIP weights download the first time someone opens visual matches, so that first request can take a while and the API container needs internet access. Later requests reuse cached model weights and stored report embeddings.

For running without Docker, see apps/web/README.md and services/api/README.md.

## Safety and privacy

- Never publish serial numbers, full addresses, phone numbers, or unique proof-of-ownership details.
- Use approximate public locations; share exact handover details privately.
- Similarity scores are ranking signals, not probabilities or proof.
- Verify ownership using details that were not included in the public report.
- This MVP does not authenticate users, moderate uploads, process claims, or send notifications. Uploaded images use local Docker storage for development; production should use private object storage.

## Roadmap

1. Core reports, search, uploads, and initial visual matching.
2. Private claim workflow and identity/ownership verification.
3. Geospatial ranking, notifications, and moderation.
4. Organization workspaces, production deployment, observability, and security review.

## License

MIT — see LICENSE.
