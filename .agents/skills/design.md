# DESIGN.md - RecoverIQ

> Starter draft. Token ROLES and RULES are decided here. Token VALUES must be copied from the
> current `app_build/frontend/src/index.css` (dark and `.light`) or chosen by the team and then
> recorded here. Run impeccable `document` to sync this file with the codebase.

## 1. Colour tokens (semantic only)

| Token | Role | Notes |
|---|---|---|
| `--bg` | Page background | |
| `--panel` | Main panel / card background | |
| `--surface` | Raised or inset surface (inputs, table header) | |
| `--line` | Borders and dividers | Must be visible at 3:1 on its neighbour |
| `--tx` | Primary text | 4.5:1 or better on `--bg` and `--panel` |
| `--mut` | Secondary text | 4.5:1 or better; do not use for critical info |
| `--acc` | Accent: primary action, links, focus | One accent only |
| `--ok` | Confirmed / paid / success | **To add** |
| `--warn` | Needs attention, broken promise, quiet-hours block | **To add** |
| `--bad` | Error, dispute, failed payment | **To add** |
| `--sim` | `SimulatedTag` and simulated figures | **To add** (replaces `#5b4a12` / `#ffd666`) |

Rules:
- Every token has a dark value and a `.light` value. Check contrast in both.
- No hex or rgb literals in components. If you need a colour, add a token here first.
- Status is never colour-only: pair it with text or an icon.
- Avoid alarm-red as a default. Reserve `--bad` for real errors.

## 2. Typography
- Choose one deliberate UI typeface (plus a monospace for ids and amounts if needed) and record
  it here. Do not leave the stack as bare `system-ui` with no hierarchy.
- Define a small scale, for example: caption, body, label, subheading, heading, display. Record
  sizes and weights once in tokens.
- Numbers in tables and KPIs use tabular figures, right-aligned.
- Line length for borrower text stays short and readable.

## 3. Spacing, shape, elevation
- One spacing scale (for example 4, 8, 12, 16, 24, 32) in tokens.
- One border-radius value for controls and one for panels.
- Prefer spacing and dividers over nested cards. Shadows are subtle and used sparingly.
- Touch targets at least 44px on mobile.

## 4. Components

| Component | Rules |
|---|---|
| `ScoreBadge` | Shows number plus label "Priority", never colour alone; reasons list sits next to it; tokens only |
| `SimulatedTag` | Uses `--sim`; present on every simulated value; readable in both themes |
| Buttons | One primary per view; primary uses `--acc`; disabled state is visible and explained |
| Forms | Visible labels, inline validation, helper text, clear success and error states |
| Tables | Header row, hover and focus states, sort, filter, search, empty state, right-aligned numbers |
| `FieldMap` | Always paired with a text list of the same visits |
| `ActivityFeed` | Polite live region; no personal data; does not steal focus |
| Offline banner | Shows "Offline - N changes queued"; each queued item has a "Queued" badge |

## 5. Required states
Loading, empty, error, offline, success, disabled - designed with real copy for every view.

## 6. Motion
- Short, purposeful transitions only (state changes, panel open). No decorative animation.
- Respect `prefers-reduced-motion`.

## 7. Copy rules
- Say what happened and what to do next. No "Something went wrong".
- Borrower screens: plain words, respectful, no pressure.
- Internal screens: precise labels ("Awaiting gateway confirmation", "Promise broken - manager
  review").

## 8. Surface modes
- **Operate:** agent, manager, executive screens. Dense, calm, fast, no decoration.
- **Read:** borrower pay page. Spacious, reassuring, one clear action.

## 9. Accessibility floor
Contrast 4.5:1 text and 3:1 UI, visible focus, keyboard path, labelled inputs, `aria-live`
for errors and live events, 360px layout without horizontal scroll.