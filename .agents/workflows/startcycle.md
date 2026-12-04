# Workflow: startcycle

Run this at the start of every work session and follow it in order. One cycle = one small,
finished, verified piece of work. Do not start a second task before the first is verified.

---

## Step 1 - Orient
1. Read `PROGRESS_LOG.md` (what was done last, what was left).
2. Read `tech_stack.md` and `.agents/agents.md`.
3. Run `git status` and note any uncommitted work. Do not overwrite it.

## Step 2 - Choose one task
Pick the highest-value item from "What is left", in this order:
1. Anything that breaks the build, the tests, or the demo script.
2. Critical or High findings from the latest `production_artifacts/audit_*.md`.
3. Planned features (Whisper speech-to-text, PostgreSQL + Alembic, real providers, cost-per-recovery
   inputs in the UI).
4. UI polish from the `design_frontend.md` backlog.

State the task, the role it serves, and how you will know it is done.

## Step 3 - Plan
List the files you will touch, the tables/endpoints/UI states involved, and the audit events and
tests that go with it. If the plan needs a new dependency or an environment variable, note it now
(see `setup_infra.md`).

## Step 4 - Build
Use the right skill for the work:
- Backend or frontend code: `generate_code.md`
- Anything visual: `design_frontend.md` (which uses **impeccable**, `PRODUCT.md` and `DESIGN.md`)
- Env, Docker, deploy, dependencies: `setup_infra.md`

## Step 5 - Verify (all of these, every cycle)
1. `pytest tests` passes.
2. `cd app_build/frontend && npm run build` passes with no TypeScript or Vite errors.
3. Walk through the demo script in `README.md` end to end. Note any step that fails.
4. **If any UI file changed:** confirm the post-edit impeccable hook ran, then run impeccable
   `critique` and `audit` on the changed screens and fix the findings (or list them).
5. **If auth, payments, messaging, audit, scoring or data handling changed:** run the
   `audit_code.md` checklist for the touched area.

If any check fails, fix it before moving on. Do not report a task as done with a failing check.

## Step 6 - Record
Update `PROGRESS_LOG.md` with: date, task, files changed, checks run and their result, and what
is left. If something was skipped or could not be verified, say so plainly.

## Step 7 - Report to the human
Give a short summary: what changed, what was verified, what is still open or risky, and the
suggested next task. Ask before starting anything large or irreversible.

---

## Guardrails for every cycle
- Never mark a case paid outside `confirm_payment`. Never skip the audit log for a state change.
- Simulated data stays labelled as simulated.
- Do not delete files, rewrite history, or change secrets without asking.
- If instructions conflict, stop and ask instead of guessing.