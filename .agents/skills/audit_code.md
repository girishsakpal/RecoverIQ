# Skill: audit_code

Use this skill to audit RecoverIQ before a demo, a deploy, or when asked for a review.
The audit REPORTS problems. Do not silently fix things while auditing: list them, then fix only
what the human approves (or what is trivially safe and clearly labelled in the report).

Output file: `production_artifacts/audit_YYYY-MM-DD.md` (use today's date).

---

## 1. Run the automated checks first

From the repo root:

```
pytest tests
cd app_build/frontend && npm run build
```

Also run impeccable `audit` on any screen changed since the last audit (accessibility, contrast,
responsive layout, keyboard navigation). Record pass/fail and the output summary in the report.

## 2. Backend checklist (`app_build/backend/`)

### Authentication and access
- [ ] Every route except login, the public pay link, and health uses the auth dependency.
- [ ] Role checks: `manager` full, `executive` read-only (no write endpoints), `agent` limited to
      cases assigned to them. Try an agent token on another agent's case: must be refused.
- [ ] Tokens expire (12h) and the signature is verified with a constant-time compare.
- [ ] **WebSocket `/ws` verifies a token on the handshake** and closes unauthenticated clients.
- [ ] **Passwords use a per-user random salt**, not a static salt. Existing users are migrated or
      re-seeded. Hash is PBKDF2-HMAC-SHA256 with a sensible iteration count.
- [ ] **`SECRET_KEY` fails fast.** If `DEMO_MODE` is not true and `SECRET_KEY` is missing or still
      `dev-change-me`, the app refuses to start.
- [ ] `/api/demo/reset` and sample-data loading are disabled when `DEMO_MODE=false` and require
      `DEMO_ADMIN_TOKEN` when enabled.
- [ ] `CORS_ORIGINS` is an explicit list in production, never `*`.

### Data protection
- [ ] Phone numbers and other personal fields are masked in every response, including exports,
      audit entries, and WebSocket events.
- [ ] WebSocket events contain no personal data (ids, status, counts only).
- [ ] All SQL is parameterised. Search for string-built SQL and f-strings near `execute`.
- [ ] Logs and error messages do not print tokens, passwords, phone numbers or borrower notes.

### Compliance and audit trail
- [ ] `audit_logs` gets a row for: case access, calls, visits/check-ins, assignments, notes,
      reminders, payment events, promise events, escalations, and status changes.
- [ ] Each audit row has actor, role, action, case id, timestamp (server time) and details.
- [ ] Quiet hours (`QUIET_START` to `QUIET_END`, IST) block reminders, including at the edges.
- [ ] Frequency cap (`MAX_REMINDERS_7D`) blocks the next reminder, counted per case.
- [ ] A blocked reminder is logged with the reason.
- [ ] A missed promise never triggers anything aggressive: it only flags the case and escalates
      to a manager for review.

### Payments
- [ ] `status='paid'` is set ONLY inside `confirm_payment`. Search the codebase for any other write.
- [ ] `confirm_payment` is idempotent: the same gateway reference twice posts once.
- [ ] Gateway callbacks verify `GATEWAY_SECRET` (signature) before acting.
- [ ] Pay links are signed and tied to one case; a link for case A cannot pay case B.
- [ ] A simulated payment is labelled as simulated in the API and in the UI.

### Scoring and assistive helpers
- [ ] Score stays deterministic and returns a reasons list with every score.
- [ ] Score is described as recovery priority, never as creditworthiness.
- [ ] `next_best_action()` outputs carry `human_review: true` unless the case is paid.
- [ ] Sentiment output is described as an indicator, and is aggregated for city/PIN views.

### Case intake
- [ ] Exactly one case per `account_id` (unique constraint, not just app logic).
- [ ] Re-importing the same CSV updates and does not duplicate. Bad rows are reported, not dropped.

## 3. Frontend checklist (`app_build/frontend/`)

- [ ] `npm run build` passes with no TypeScript errors.
- [ ] No hardcoded hex colours in components (`ScoreBadge.tsx`, `SimulatedTag.tsx`, `App.tsx`);
      semantic tokens only.
- [ ] Theme toggle uses `classList`, persists to `localStorage`, and works in both themes.
- [ ] Offline queue (`offline.ts`) covers notes, check-ins and promises; each item is validated
      before queuing; each item carries a client timestamp sent to the server (`stamp(ts)`).
- [ ] Promise creation sends the offline timestamp like notes and check-ins do.
- [ ] Rejected sync items are shown to the user with a reason, never dropped silently.
- [ ] Role-restricted routes are guarded in the UI AND enforced by the API.
- [ ] `SimulatedTag` appears wherever data is simulated.
- [ ] impeccable `audit` findings (contrast, focus, 360px layout, keyboard) are resolved or listed.

## 4. Tooling and process checklist

- [ ] `.agents/hooks.json` points at `.agents\skills\impeccable\scripts\impeccable.cmd`
      (plural `.agents`, inside the repo). Edit a UI file and confirm the hook output appears.
- [ ] `scripts/check_versions.ps1` run if dependencies changed.
- [ ] `.env` is not committed; `.env.example` exists and lists every variable.
- [ ] `Dockerfile`, `docker-compose.yml`, `Caddyfile`, `DEPLOY.md` match the current ports and env.

## 5. Production gate (do not claim "production ready" unless all are done)

- [ ] PostgreSQL with connection pooling and Alembic migrations (or `PRAGMA journal_mode=WAL` and a
      clear note if staying on SQLite for the demo)
- [ ] Encryption at rest and in transit
- [ ] Written data-retention policy
- [ ] Real payment gateway and SMS/WhatsApp providers behind their own sandbox tests
- [ ] Compliance review of contact-time and fair-practice rules against current regulation

## 6. Report format

```
# Audit - YYYY-MM-DD
Scope: <files / areas checked>
Automated: pytest <pass/fail>, npm run build <pass/fail>, impeccable audit <summary>

## Findings
| ID | Severity | Area | File:line | Problem | Suggested fix |
|----|----------|------|-----------|---------|---------------|
| A1 | Critical / High / Medium / Low | ... | ... | ... | ... |

## Passed checks
<short list>

## Not checked / blocked
<anything you could not verify and why>
```

Severity guide: **Critical** = data exposure, wrong payment status, auth bypass.
**High** = missing audit entry, missing validation that can corrupt a case.
**Medium** = UX or reliability problems. **Low** = polish.
Never mark an item as passed unless you actually checked it.