# RecoverIQ: Agent Rules

## Project in one line
RecoverIQ is an AI-assisted debt-collections platform where every overdue account has one shared case, every action is traceable, and a case closes only after verified payment confirmation. Built for Quasar Hackathon 2026, FinTech problem statement.

## Read these first, in this order, every session
1. `.agents/agents.md` (this file)
2. `docs/` (concept document and problem statement)
3. `tech_stack.md` (pinned versions)
4. `PROGRESS_LOG.md` (done and next)

## Folder map
```
RecoverIQ/
  .agents/          skills/, workflows/startcycle.md, agents.md
  app_build/
    backend/        FastAPI: main.py, db.py, scoring.py, agents.py, runner.py
    frontend/       React + Vite + Tailwind + Zustand
  tests/            pytest (API + deploy safety)
  docs/  production_artifacts/  scripts/
  Dockerfile  docker-compose.yml  Caddyfile  DEPLOY.md
```

## Non-negotiable rules
- A case is `paid` only inside `runner.confirm_payment` (gateway confirmation, idempotent). Never set it elsewhere.
- The score is a recovery-priority score, never a creditworthiness score or a default prediction. Always return reasons.
- Sentiment is an indicator only; show it aggregated, never as proof of intent.
- A broken promise escalates to a manager; no automatic aggressive action.
- Reminders respect quiet hours and the frequency cap. Mask phone numbers in API output. Least-privilege roles.
- Every access or change writes an `audit_logs` row.
- Synthetic data only. Label simulated gateway, messaging and metrics (`SimulatedTag`).
- Use only versions from `tech_stack.md`. Prioritise a reliable end-to-end workflow over unfinished AI features.
