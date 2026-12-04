# Skill: design_frontend

Use this skill for ANY change to `app_build/frontend/` that affects what a user sees:
views, panels, components, CSS, copy, icons, layout, theme.

This skill works together with **impeccable** (`.agents/skills/impeccable/`), which exists to
stop generic "AI slop" UI from shipping. Impeccable is the design authority. This file adds
the RecoverIQ-specific rules on top of it.

---

## 1. Read before you edit (in this order)

1. `PRODUCT.md` - who the users are, tone, what RecoverIQ must never look or sound like.
2. `DESIGN.md` - tokens, type, spacing, component rules, state rules.
3. `.agents/skills/impeccable/SKILL.md` and its `reference/craft-floor.md`.
4. The file you are about to change, plus the components it already uses.

If `PRODUCT.md` or `DESIGN.md` is missing or stale, run impeccable `init` and then `document`
first, and review the result with the human before building on it.

## 2. Surface mode (impeccable)

| Screen | Mode | What it means here |
|---|---|---|
| `Worklist.tsx`, `CaseDetail.tsx` (agent) | **Operate** | One-handed, glanceable, fast, works offline, no decoration |
| `Dashboard.tsx`, `AuditPanel.tsx`, `SentimentPanel.tsx`, `ActivityFeed.tsx` (manager / executive) | **Operate** | Dense but scannable, tables you can sort and filter, calm colour |
| `PayView.tsx` (borrower, public) | **Read** | Reassuring, plain language, one clear action, no jargon, no pressure |
| `Login.tsx` | **Operate** | Minimal, no marketing |

## 3. RecoverIQ non-negotiables (never break these for style)

- **Simulated data is always labelled.** Use `SimulatedTag` on anything simulated (gateway, SMS,
  cost-per-recovery assumptions, demo seed data).
- **No fabricated rankings.** Leaderboards and progress views use only recorded outcomes.
- **Never show a case as paid or closed** until `confirm_payment` has succeeded. Before that,
  show an explicit state such as "Awaiting gateway confirmation".
- **Score is a recovery priority, not creditworthiness.** Label it "Priority" and always show the
  reasons list beside the number.
- **Sentiment is an indicator, not proof.** Label it as such and show it aggregated, never as a
  verdict on one borrower.
- **Mask personal data** the same way the API does (`XXXXXX1234`). The UI must never reconstruct
  or reveal what the API masked.
- **Borrower-facing copy is respectful.** No threats, no urgency tricks, no shaming words. If a
  hardship signal exists, copy offers help, not pressure.
- **Role-restricted views.** Agents see only assigned cases. Executives are read-only.

## 4. Anti-slop rules (impeccable's job, enforced here)

Do not ship any of these. If you notice one already in the code, report it and fix it.

- Default `system-ui`-only typography with no hierarchy. Choose the type scale from `DESIGN.md`.
- Hardcoded hex colours in components (current offenders: `ScoreBadge.tsx`, `SimulatedTag.tsx`,
  `App.tsx` using `#5b4a12` / `#ffd666`). Use semantic tokens only.
- Purple-to-blue gradients, glassmorphism everywhere, glowing borders, gradient text.
- Identical card grids with an icon, a heading and two lines of filler on each card.
- Cards inside cards inside cards. Group with spacing and dividers instead.
- Emoji used as icons. Use one consistent icon set.
- Placeholder or generic copy ("Lorem", "Welcome to your dashboard", "Something went wrong").
- Centred hero blocks, giant rounded buttons, and decoration on Operate screens.
- Colour as the only signal (status must also have text or an icon).
- Animation that delays work. Respect `prefers-reduced-motion`.

## 5. Tokens and theme

- Use only the semantic tokens: `--bg`, `--panel`, `--surface`, `--line`, `--tx`, `--mut`, `--acc`.
- Add status tokens instead of inline colours: `--ok`, `--warn`, `--bad`, `--sim` (for the
  simulated tag), each with a dark and a `.light` value, each meeting contrast rules.
- Theme toggle: use `document.documentElement.classList.toggle('light', ...)`, never overwrite
  `className`. Persist the choice in `localStorage` (wrapped in try/catch) and read it on load.

## 6. Mobile-first and offline rules

- Design at 360px width first. Touch targets are at least 44px. Primary action reachable by thumb.
- Every agent screen shows connection state. When offline, show a visible "Offline - N changes
  queued" banner and a per-item "Queued" badge. After sync, show success or the server's reason
  for rejection.
- Forms validate on the client BEFORE queuing. A queued item that the server will reject is a bug.
  (Example: `Record promise` must require amount > 0 and a non-empty due date.)

## 7. Required states for every view

For each view or panel, make sure all of these exist and have real copy:
**loading, empty, error, offline, success, and disabled**. Tables need hover, focus, sort,
filter and search where there are more than ~10 rows.

## 8. Accessibility floor

- Text contrast at least 4.5:1 (3:1 for large text and UI borders), in both themes.
- Visible focus ring on every interactive element; full keyboard path through forms.
- Labels tied to inputs (no placeholder-only labels). Errors announced with `aria-live`.
- Live events (WebSocket activity feed) use a polite live region and never steal focus.
- Maps (`FieldMap.tsx`) have a text alternative list of the same visits.

## 9. Known UI backlog (do these when asked to improve the UI)

1. `CaseDetail.tsx`: split the flat card into clear sections - Case summary, Check-in, Notes
   (type + voice), Promise to pay, Reminder, History. Add labels, inline validation and
   confirmation states. Keep the primary action in a sticky bottom bar on mobile.
2. `Dashboard.tsx`: table row hover and focus states, empty-state message, sort, filter, search.
3. Replace hardcoded colours with tokens (see section 5).
4. Theme toggle fix (see section 5).

## 10. Workflow with impeccable for every UI task

1. Read `PRODUCT.md`, `DESIGN.md`, impeccable `SKILL.md` (section 1).
2. Make the change following sections 3 to 8.
3. The post-edit hook (`.agents/hooks.json`) runs the impeccable detector. If it prints
   findings, fix them. If the hook does not run, tell the human - do not skip it silently.
4. Run impeccable `critique` on the screen you changed (UX heuristic scoring).
5. Run impeccable `audit` (accessibility, contrast, responsive, keyboard).
6. Use impeccable `polish` for finishing, `harden` for empty/error/edge states, `clarify` for copy,
   and `bolder` only if a screen looks timid or generic.
7. Run `npm run build` and fix every TypeScript and Vite error.

## 11. Definition of done (UI)

- [ ] No hardcoded colours, only tokens, correct in dark and light
- [ ] All seven required states present with real copy
- [ ] Works at 360px and with keyboard only
- [ ] Offline and validation behaviour checked
- [ ] `SimulatedTag` present wherever data is simulated
- [ ] impeccable `critique` and `audit` run, findings fixed or listed
- [ ] `npm run build` passes