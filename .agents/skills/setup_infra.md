# Skill: setup_infra

Use this skill for environment variables, Docker, Caddy, deployment, dependencies and the
demo-versus-production switch. Commands below are PowerShell (the project is on Windows).

---

## 1. Environment variables

Every variable must appear in `.env.example` with a safe placeholder and a one-line comment.
Never commit a real `.env`.

| Variable | Purpose | Rule |
|---|---|---|
| `DEMO_MODE` | `true` enables demo seeding, sample data and reset | **Must be `false` in production** |
| `SECRET_KEY` | Signs bearer tokens | Required. At least 32 random characters. App must refuse to start with a missing or `dev-change-me` value when `DEMO_MODE=false` |
| `SEED_PASSWORD` | Password for seeded demo users | Used only when `DEMO_MODE=true`. Never reuse a real password |
| `DEMO_ADMIN_TOKEN` | Guards `/api/demo/reset` | Required if reset is enabled. Random, not guessable |
| `GATEWAY_SECRET` | Verifies payment gateway callbacks | Required whenever a gateway (even sandbox) is connected |
| `CORS_ORIGINS` | Allowed browser origins | Explicit list. Never `*` in production |
| `FIELD_THRESHOLD` | Score at or above which a case goes to field (default 60) | Configurable policy value |
| `QUIET_START`, `QUIET_END` | Quiet hours in IST (default 20 and 8) | Review against current contact-time rules before real use |
| `MAX_REMINDERS_7D` | Reminder cap per case in 7 days (default 3) | Configurable policy value |
| cost-per-recovery inputs | Assumed cost used on the dashboard | Always shown as an assumption with `SimulatedTag` |

Generate a secret:

```
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

## 2. Demo mode versus production

**Demo (hackathon):** `DEMO_MODE=true`, seeded users (`manager`, `exec`, `agent1`, `agent2`),
sample CSV, simulated gateway and messaging, all clearly labelled as simulated.

**Production:** `DEMO_MODE=false`, no seeded users, no demo reset, real secrets from the
environment, HTTPS only, explicit CORS. See the production gate below.

Before any non-demo deploy, run the `audit_code` skill and fix every Critical and High finding.

## 3. Local run and verification

```
# backend tests
pytest tests

# frontend build
cd app_build/frontend
npm install
npm run build

# containers
docker compose up --build
```

After the stack is up: log in as each role, walk through the demo script in `README.md`, and
confirm the WebSocket feed only works with a valid token.

## 4. Docker and Caddy

- `Dockerfile`: pin base image versions, run as a non-root user, copy only what is needed, no
  secrets baked into the image.
- `docker-compose.yml`: pass secrets through environment or an env file, mount a named volume for
  the database file, define a health check, and do not expose the app port directly when Caddy
  fronts it.
- `Caddyfile`: terminate HTTPS, proxy `/api` and `/ws` (WebSocket upgrade must work), serve the
  built frontend, and set security headers.
- Keep `DEPLOY.md` in sync with any change to ports, volumes or variables.

## 5. Database

- Demo: SQLite is fine. Turn on `PRAGMA journal_mode=WAL` and keep the DB on a persistent volume.
  Back it up before every reset.
- Production: PostgreSQL with connection pooling, Alembic migrations, automated backups, and a
  tested restore. Do not store real borrower data in SQLite.

## 6. Dependencies

- When a Python or npm dependency changes, run `scripts/check_versions.ps1`, update
  `tech_stack.md`, and re-run the tests and the frontend build.
- Pin versions. Do not add a dependency for something small that the standard library handles.
- Do not use an install script or package you cannot explain to the team.

## 7. Secrets and safety rules

- No secrets, tokens or real phone numbers in git history, logs, screenshots or the README.
- Payment and messaging stay in **sandbox / simulated** mode until the compliance review is done.
- Rotate `SECRET_KEY` and `DEMO_ADMIN_TOKEN` if they were ever shared in chat or a screenshot.

## 8. Production gate

Do not describe the system as production-ready until all of these are true:

- [ ] `DEMO_MODE=false` with real secrets and no seeded users
- [ ] PostgreSQL + Alembic + backups
- [ ] Encryption at rest and in transit
- [ ] Written data-retention policy implemented
- [ ] WebSocket authenticated, per-user password salts, `SECRET_KEY` fail-fast (see `audit_code`)
- [ ] Real gateway and messaging providers tested in their sandboxes
- [ ] Compliance review of contact times and fair-practice rules by a qualified person
- [ ] Latest `production_artifacts/audit_YYYY-MM-DD.md` has no open Critical or High items