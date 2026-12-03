---
name: startcycle
description: Build loop for RecoverIQ. Run at the start of every session and after every completed task.
---
# Start Cycle (RecoverIQ)
## Step 0: Orient
Read `.agents/agents.md`, `tech_stack.md`, `PROGRESS_LOG.md`.
## Step 1: Pick the next phase item
Phase 1 auth + CSV intake. Phase 2 scoring + channel + allocation. Phase 3 worklist, visits, promises, payment sandbox. Phase 4 dashboards, offline sync, analytics, compliance audit.
## Step 2: Build, then check
1. `pytest tests` must pass. 2. `cd app_build/frontend && npm run build` must pass. 3. Walk the demo script in `README.md`.
## Step 3: Log
Update `PROGRESS_LOG.md` (done, next, gaps) in the same commit.
