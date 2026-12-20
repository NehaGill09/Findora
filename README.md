# Findora

**Find what was lost. Reunite what matters.**

Findora is an AI-assisted lost-and-found platform. People can report lost or found belongings, discover potential matches, and coordinate safe returns without exposing sensitive ownership details.

## Project status

🚧 Early development — foundation and MVP scaffolding.

## MVP features

- Report lost and found items with descriptions, category, date, and approximate location.
- Browse and filter public reports.
- Candidate matching using explainable signals (category, keywords, color, date, and proximity).
- Claim workflow that keeps private ownership details out of public listings.
- REST API with health checks and local Docker development.

> Image similarity is an extension point in this first scaffold. Do not treat a candidate match as proof of ownership; use private verification before returning an item.

## Architecture

- **Web:** Next.js App Router, TypeScript, Tailwind CSS.
- **API:** FastAPI, Pydantic, SQLAlchemy.
- **Database:** PostgreSQL + PostGIS-ready location fields.
- **Local development:** Docker Compose.

## Quick start

1. Copy `.env.example` to `.env`.
2. Run `docker compose up --build`.
3. Open the web app at http://localhost:3000 and API docs at http://localhost:8000/docs.

For running without Docker, see [apps/web/README.md](apps/web/README.md) and [services/api/README.md](services/api/README.md).

## Safety and privacy

- Never publish serial numbers, full addresses, phone numbers, or unique proof-of-ownership details.
- Use approximate public locations; share exact handover details privately.
- A similarity score is a lead, not a verdict.
- Verify ownership using details that were not included in the public report.
- This MVP does not authenticate users, moderate uploads, process claims, perform AI visual matching, process payments, or guarantee item recovery. Uploaded images use a local Docker volume for development; production should use private object storage.

## Roadmap

1. Core reports and search.
2. Match ranking and private claim workflow.
3. Image embeddings and visual similarity.
4. Notifications, moderation, and organization workspaces.
5. Production deployment, observability, and security review.

## License

MIT — see [LICENSE](LICENSE).
