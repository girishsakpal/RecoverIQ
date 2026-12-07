# Progress Log
## Done
- Phase 1: auth (roles), CSV intake (one case per account), SQLite schema.
- Phase 2: explainable rule scoring, channel decision, PIN/workload allocation, next-best-action, sentiment indicator.
- Phase 3: agent worklist, GPS check-in, notes, promises, reminders (quiet hours, frequency cap), borrower pay page, idempotent sandbox gateway confirmation.
- Phase 4 (partial): manager/exec dashboard, audit log, live WebSocket feed, regional sentiment, Docker + Caddy deploy.
## Done (update 2)
- Full-width responsive layout, Leaflet field map, browser voice dictation, offline queue + sync with cached worklist/cases, cost per recovery (configured assumptions).
## Next
- External / production-gate items: Whisper server-side speech-to-text, PostgreSQL + Alembic, real payment gateway & SMS/WhatsApp providers, Celery + Redis, encryption at rest, data-retention policy.
## Done (update 3 — 2026-12-07)
- Baseline code audit written to `production_artifacts/audit_2026-12-07.md`; hardened `/ws` auth, fail-fast `SECRET_KEY`, `/api/cases/load-sample` demo guard, per-user password salts, SQLite WAL mode, `audit_logs.role`, `reminder_blocked` logging, offline promise `ts`, `PRODUCT.md`/`DESIGN.md`, semantic theme tokens, and refactored frontend views/accessibility.
## Done (update 4 — 2026-12-07)
- Fixed `CaseDetail['audit']` TypeScript type (`role?: string`) in `app_build/frontend/src/api/client.ts`.
- Added configurable cost-per-recovery rate inputs (`visit_cost`, `msg_cost`) to `GET /api/dashboard` (`app_build/backend/main.py`) and `Dashboard.tsx` (labelled with `ASSUMPTION`), plus test coverage in `tests/test_api_endpoints.py`.
- Verified `pytest tests` (16/16 passed) and `cd app_build/frontend && npm run build` (`tsc -b && vite build` passed, `dist/` built).
## Known gaps / Not verified locally
- `impeccable` CLI (`context`, `detect`, `shot`) could not download engine `0.1.36` in the offline sandbox; UI changes were verified statically against `design_frontend.md`, `DESIGN.md`, and `craft-floor.md`.
- `docs/` still needs the concept document and Quasar problem statement added manually.
