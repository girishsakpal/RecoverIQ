# Deploying RecoverIQ on AWS Lightsail
RecoverIQ runs as one Docker web service behind Caddy (automatic Let's Encrypt HTTPS and `/ws` proxying).

## Environment variables (`.env`)
| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `10000` | Port bound by Uvicorn in the container |
| `DATABASE_URL` | `sqlite:////data/recoveriq.db` | SQLite file, persisted at `/srv/recoveriq-data` on the host |
| `APP_DOMAIN` | `localhost` | Domain served by Caddy (e.g. `<static-ip>.sslip.io`) |
| `CORS_ORIGINS` | dev origins | Set to `https://<APP_DOMAIN>` in production |
| `SECRET_KEY` | `dev-change-me` | Signs login tokens and borrower pay links. MUST be set |
| `SEED_PASSWORD` | `demo123` | Initial password of seeded users. Change it |
| `DEMO_MODE` | `false` | Seeds sample cases and enables `/api/demo/reset` |
| `DEMO_ADMIN_TOKEN` | unset | Required in `X-Demo-Admin-Token` for `POST /api/demo/reset` |
| `GATEWAY_SECRET` | unset | Shared secret for a real gateway webhook (`X-Gateway-Secret`) |
| `FIELD_THRESHOLD`, `QUIET_START`, `QUIET_END`, `MAX_REMINDERS_7D`, `TZ_OFFSET_MIN` | 60, 20, 8, 3, 330 | Routing and fair-practice policy |
| `COST_PER_VISIT`, `COST_PER_MESSAGE` | 350, 2 | Configured cost assumptions for dashboard cost-per-recovery |

## Steps
1. Create a 2 GB Ubuntu 24.04 Lightsail instance, attach a Static IP, open ports 22, 80, 443.
2. Use `<STATIC_IP>.sslip.io` as `APP_DOMAIN` if you have no domain.
3. On the VM:
```bash
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2 git
git clone <repo> RecoverIQ && cd RecoverIQ
cp .env.example .env && nano .env        # set APP_DOMAIN, CORS_ORIGINS, SECRET_KEY, SEED_PASSWORD
sudo mkdir -p /srv/recoveriq-data
sudo chown -R 10001:10001 /srv/recoveriq-data
sudo docker compose up -d --build
curl https://$APP_DOMAIN/health           # {"status":"ok"}
```
Update: `git pull && sudo docker compose up -d --build`. Back up `/srv/recoveriq-data`.
Before real borrower data: move to PostgreSQL, add real gateway/SMS providers, encryption at rest, retention policy, and a compliance review.
