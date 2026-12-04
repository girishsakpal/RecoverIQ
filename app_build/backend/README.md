# RecoverIQ backend (FastAPI + SQLite)
Files: `main.py` API + WebSocket + auth + static SPA, `db.py` data layer, `scoring.py` explainable rules, `agents.py` assistive helpers (next-best-action, sentiment, voice-to-case candidates, allocation), `runner.py` reminders / simulated gateway / promise tracking.
Run: `python -m venv .venv && pip install -r requirements.txt && DEMO_MODE=true fastapi run main.py` (docs at /docs).
Demo logins (password `SEED_PASSWORD`, default demo123): manager, exec, agent1, agent2. Gateway and messaging are SIMULATED.
