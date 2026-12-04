# RecoverIQ: Tech Stack (pinned)
Rule: only use the versions in this file. Do not run `npm update` or `pip install -U` on listed packages. If a change is needed, ask first and update this file in the same commit.

| Area | Choice | Pin |
|---|---|---|
| Python | 3.13.x | Range |
| Node.js | 24.x LTS | Range |
| Backend | fastapi[standard] (brings uvicorn, pydantic v2, python-multipart) | `>=0.163.0,<0.164` |
| Database | SQLite via stdlib `sqlite3` (PostgreSQL later) | bundled |
| Auth | HMAC-signed token, PBKDF2 passwords (stdlib only) | n/a |
| Frontend | React 19, Vite 8, TypeScript 5.9, Tailwind 4, Zustand 5, lucide-react | see `package.json` |
| Deploy | Docker, Caddy 2 | `caddy:2-alpine` |

Run `scripts/check_versions.ps1` to compare against the registries, then commit `package-lock.json`.
Not used yet (planned): Whisper speech-to-text, Leaflet/OpenStreetMap, Celery + Redis, real payment/SMS providers.

Added: leaflet ^1.9.4 + @types/leaflet (field map, OpenStreetMap tiles). Voice input uses the browser Web Speech API (Chrome/Edge); Whisper remains planned.
