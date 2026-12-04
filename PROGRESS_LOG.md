# Progress Log
## Done
- Phase 1: auth (roles), CSV intake (one case per account), SQLite schema.
- Phase 2: explainable rule scoring, channel decision, PIN/workload allocation, next-best-action, sentiment indicator.
- Phase 3: agent worklist, GPS check-in, notes, promises, reminders (quiet hours, frequency cap), borrower pay page, idempotent sandbox gateway confirmation.
- Phase 4 (partial): manager/exec dashboard, audit log, live WebSocket feed, regional sentiment, Docker + Caddy deploy.
## Next
- Offline cache and sync for the agent app, Leaflet map, Whisper voice-to-case, PostgreSQL + Alembic, real gateway/SMS sandbox, cost-per-recovery inputs.
## Known gaps
- Frontend not compiled or type-checked yet: run `npm install && npm run build` and fix any errors.
- No `package-lock.json` yet (generate with `npm install`).
