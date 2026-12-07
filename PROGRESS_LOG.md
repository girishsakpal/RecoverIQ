# Progress Log
## Done
- Phase 1: auth (roles), CSV intake (one case per account), SQLite schema.
- Phase 2: explainable rule scoring, channel decision, PIN/workload allocation, next-best-action, sentiment indicator.
- Phase 3: agent worklist, GPS check-in, notes, promises, reminders (quiet hours, frequency cap), borrower pay page, idempotent sandbox gateway confirmation.
- Phase 4 (partial): manager/exec dashboard, audit log, live WebSocket feed, regional sentiment, Docker + Caddy deploy.
## Done (update 2)
- Full-width responsive layout, Leaflet field map, browser voice dictation, offline queue + sync with cached worklist/cases, cost per recovery (configured assumptions).
## Next
- Whisper server-side speech-to-text, PostgreSQL + Alembic, real gateway/SMS sandbox, cost-per-recovery inputs.
## Done (update 3 — 2026-12-07)
- Baseline code audit written to `production_artifacts/audit_2026-12-07.md` (covering `audit_code.md` & `design_frontend.md`).
- Security & compliance hardening (`app_build/backend/`):
  - Authenticated `/ws` WebSocket handshake with signed bearer token (`main.py`, `ws.ts`) and removed free-text check-in `outcome` from WS broadcasts.
  - Added fail-fast `SECRET_KEY` check when `DEMO_MODE=false`, disabled `/api/cases/load-sample` when `DEMO_MODE=false`, and switched password hashing to per-user random salts (backward-compatible with legacy hashes).
  - Enabled SQLite `PRAGMA journal_mode=WAL` + `busy_timeout=5000`, added `role` column to `audit_logs`, logged `reminder_blocked` events in `runner.send_reminder`, and added offline `ts` support to `PromiseIn`.
  - Extended `tests/test_api_endpoints.py` and `tests/test_deploy_safety.py` for the new guards.
- Infrastructure (`Dockerfile`, `DEPLOY.md`): added non-root container user (`appuser`, UID 10001) and documented `/srv/recoveriq-data` ownership and cost assumption env vars.
- Design system & frontend UX (`PRODUCT.md`, `DESIGN.md`, `app_build/frontend/src/`):
  - Created root `PRODUCT.md` and `DESIGN.md` synced with `index.css` semantic tokens (`--ok`, `--warn`, `--bad`, `--info`, `--sim` for dark and `.light` themes) and removed hardcoded hex colors from UI components.
  - Fixed theme toggle to use `classList.toggle('light', ...)` + `localStorage` persistence; added client-side validation + server rejection reasons + per-case `Queued` badges in `offline.ts`, `useStore.ts`, `Worklist.tsx`, and `CaseDetail.tsx`.
  - Refactored `CaseDetail.tsx` (sectioned layout, `<label>`s, inline validation, sticky mobile bar), `Dashboard.tsx` (search, channel/status filters, sortable columns, keyboard rows, empty state, `ASSUMPTION` tag), `FieldMap.tsx` (paired text visit list), `ActivityFeed.tsx` (`aria-live="polite"`), `VoiceButton.tsx` (`lucide-react` icons), `Login.tsx`, `PayView.tsx`, `AuditPanel.tsx`, and `SentimentPanel.tsx`.
- Verification run:
  - `python -m py_compile` passed on all backend and test files.
  - Direct Python smoke test passed (WAL mode, per-user salt + legacy fallback, token verification, fail-fast secret check, `load_sample` disabled outside demo, blocked reminder audit logging, `PromiseIn` with `ts`, idempotent payment confirmation).
## Known gaps / Not verified locally
- `pytest tests` could not run here (`pytest` and `httpx` are not installed in the local Python environment).
- `cd app_build/frontend && npm run build` could not run here (`node`/`npm` are not on `PATH` and `node_modules` is not installed; `package-lock.json` is already present).
- `impeccable` CLI (`context`, `detect`, `shot`) could not download engine `0.1.36` in the offline sandbox; UI changes were verified statically against `design_frontend.md`, `DESIGN.md`, and `craft-floor.md`.
- `docs/` still needs the concept document and Quasar problem statement added manually.
