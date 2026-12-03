# RecoverIQ (prototype)
AI-powered debt collections platform for banks and NBFCs. One case per account, explainable priorities, field + digital recovery, verified payment closure, full audit trail. Synthetic data only.

Run locally:

    cd app_build/backend && python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    DEMO_MODE=true fastapi run main.py          # or: uvicorn main:app --reload
    # second terminal (dev UI with hot reload)
    cd app_build/frontend && npm install && npm run dev      # http://localhost:5173

Single-process alternative: `npm run build` in the frontend, then the backend serves `frontend/dist` at http://127.0.0.1:8000. API docs: /docs.

Demo logins (password = `SEED_PASSWORD`, default `demo123`): `manager`, `exec`, `agent1` (PIN 400001), `agent2` (PIN 411001).
Demo script: manager > Import `app_build/backend/sample_accounts.csv` > Score & route > Allocate > agent opens case > GPS check-in, note, promise, reminder > open pay link > Simulate gateway confirm > dashboard and audit update.

Optional env: see `.env.example`. Tests: `pip install pytest && pytest tests`.
Deploy with Docker Compose + Caddy (automatic HTTPS): see `DEPLOY.md`, `Dockerfile`, `docker-compose.yml`, `Caddyfile`.
Gateway, SMS/WhatsApp and GPS-free metrics are SIMULATED; label them as such in demos.
