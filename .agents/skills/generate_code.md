# Skill: generate_code

Use this skill when adding or changing backend or frontend code in RecoverIQ.
For anything visual, ALSO follow `design_frontend.md` (which uses impeccable).
For anything touching secrets or deployment, ALSO follow `setup_infra.md`.

---

## 1. Project map

```
app_build/
  backend/
    main.py      routes, auth, RBAC, WebSocket, background loop
    db.py        SQLite access (thread-safe), schema, helpers
    scoring.py   deterministic priority score + channel routing
    agents.py    sentiment, extract_fields, next_best_action, allocate_case
    runner.py    send_reminder, confirm_payment, check_promises
    sample_accounts.csv
  frontend/src/
    views/       Login, Dashboard, Worklist, CaseDetail, PayView
    panels/      AuditPanel, SentimentPanel, ActivityFeed
    components/  FieldMap, VoiceButton, ScoreBadge, SimulatedTag
    store/       useStore.ts (state, theme), offline.ts (offline queue)
    api/         API client
tests/           test_api_endpoints.py, test_deploy_safety.py
```

Keep this structure. Put new code in the module that already owns that concern.

## 2. Rules that apply to every change

1. **One case per account.** Never create a second case for an `account_id`.
2. **Audit everything that changes state.** Every endpoint or job that changes a case, promise,
   payment, assignment, note, reminder or status must write an `audit_logs` row (actor, role,
   action, case id, details, server timestamp).
3. **Paid only through `confirm_payment`.** No other code path may set `status='paid'`.
   Payments are idempotent on the gateway reference.
4. **Least privilege.** New routes declare their allowed roles explicitly. Agents only reach their
   assigned cases. Executives are read-only.
5. **Mask personal data** in all responses, audit details and WebSocket events.
6. **Explainable by default.** Anything that scores, ranks, suggests or routes returns a list of
   plain-language reasons. Suggestions carry `human_review: true`.
7. **No aggressive automation.** A broken promise flags and escalates for a human. It does not
   trigger pressure, repeated messages or automatic visits.
8. **Respect contact rules.** Reminders go through `send_reminder`, which enforces quiet hours and
   the 7-day cap. Never send around it.
9. **Simulated stays simulated.** Anything not real (gateway, SMS, WhatsApp, cost per recovery
   assumptions) is marked so in the response (`simulated: true`) and the UI (`SimulatedTag`).
10. **Config from environment**, never hardcoded: thresholds, quiet hours, caps, secrets.
11. **Parameterised SQL only.** Never build SQL with string formatting.
12. **Never invent data in the UI or API** (rankings, rates, sentiments) that was not recorded.

## 3. Backend conventions

- Python, type hints on new functions, small functions, no global mutable state besides the DB
  helper.
- Validate input at the route (Pydantic models). Reject with a clear 4xx message.
- Use server time for audit rows. Where an offline client sends a timestamp, accept it only as
  `client_ts` via the existing `stamp()` helper and keep server time as well.
- Changes to scoring: keep it deterministic and cheap to explain; update the reasons text and the
  tests together. Thresholds come from env (`FIELD_THRESHOLD`).
- Schema changes: add them in `db.py` in a backward-safe way (new columns with defaults) and add a
  note to `PROGRESS_LOG.md`. When PostgreSQL arrives, convert these to Alembic migrations.

## 4. Frontend conventions

- React + TypeScript with strict typing. No `any` unless commented with a reason.
- Folders as in section 1. One component per file; views compose panels and components.
- State lives in `useStore.ts`. Network calls go through the `api/` client, never inline `fetch`
  in a component.
- **Offline-compatible by default.** Any new agent action (note, check-in, promise, etc.) must:
  1. validate on the client first,
  2. go through the `offline.ts` queue when offline,
  3. carry a client timestamp,
  4. show a "Queued" state and a clear success or rejection after sync.
- Styling uses semantic tokens only (see `DESIGN.md`). No inline hex colours.
- Do not store tokens or personal data in `localStorage` beyond what already exists. Wrap storage
  access in try/catch.
- Visual work follows `design_frontend.md` and impeccable. Do not hand-roll a new look.

## 5. Adding a feature: step by step

1. Restate the requirement and which role uses it.
2. List the tables, endpoints, UI states and audit events involved.
3. Backend first: schema, function, route with role check, audit row, masking.
4. Add or extend tests in `tests/` (happy path, wrong role, bad input, duplicate/idempotent case).
5. Frontend: store action, API call, view/panel, all UI states, offline path.
6. Run `pytest tests` and `cd app_build/frontend && npm run build`.
7. If UI changed, run the impeccable checks from `design_frontend.md`.
8. Update `PROGRESS_LOG.md` (what changed, what is left).

## 6. Tests to always consider

- Agent cannot read or write another agent's case.
- Executive cannot write.
- Same CSV imported twice gives the same number of cases.
- Payment confirmation twice posts once; a case is not `paid` before confirmation.
- Reminder blocked inside quiet hours and after the cap.
- Broken promise marks `broken` and escalates, and nothing else.
- Masked fields stay masked in API, audit and WebSocket output.
- Offline promise with amount <= 0 or no due date is rejected on the client.

## 7. Do not

- Add a real borrower data source, real gateway keys or real SMS keys to the repo.
- Present simulated numbers as measured results.
- Call a priority score a credit score or a prediction of default.
- Add new dependencies without noting them in `tech_stack.md` and running
  `scripts/check_versions.ps1`.