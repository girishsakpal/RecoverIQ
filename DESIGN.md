# DESIGN.md - RecoverIQ

## 1. Colour tokens (semantic only)
Defined in `app_build/frontend/src/index.css` for dark (`:root`) and light (`.light`) themes.

| Token | Role | Dark | Light |
|---|---|---|---|
| `--bg` | Page background | `#0f1419` | `#f5f3ee` |
| `--panel` | Main panel / card background | `#171d25` | `#ebe7de` |
| `--surface` | Raised or inset surface (inputs, table header) | `#222b36` | `#e0dbd0` |
| `--line` | Borders and dividers | `#333e4c` | `#bdb5a4` |
| `--tx` | Primary text (>=4.5:1) | `#e7e2d6` | `#1a1f26` |
| `--mut` | Secondary text (>=4.5:1) | `#9aa3b0` | `#4b535e` |
| `--acc` | Accent: primary action, links, focus | `#2563eb` | `#1d4ed8` |
| `--ok` / `--ok-bg` | Confirmed / paid / success | `#4ade80` / `#143322` | `#166534` / `#dcfce7` |
| `--warn` / `--warn-bg` | Needs attention, broken promise, offline queue | `#fbbf24` / `#42300b` | `#92400e` / `#fef3c7` |
| `--bad` / `--bad-bg` | Error, dispute, high-priority field flag | `#fca5a5` / `#4a1d1d` | `#991b1b` / `#fee2e2` |
| `--info` / `--info-bg` | Digital route / informational badge | `#93c5fd` / `#18314f` | `#1e40af` / `#dbeafe` |
| `--sim` / `--sim-bg` | `SimulatedTag` and simulated/assumed figures | `#fde047` / `#42350c` | `#854d0e` / `#fef9c3` |

Rules:
- Every token has both dark and `.light` values meeting WCAG AA contrast.
- No hex or rgb literals in React components; use CSS custom properties or token classes.
- Status is never colour-only: pair with text or an icon.
- Avoid alarm-red as a default; reserve `--bad` for errors, disputes, and high-priority field flags.

## 2. Typography
- UI font stack: `'Inter', system-ui, -apple-system, sans-serif` (`--font-sans`), monospace `'JetBrains Mono', ui-monospace, monospace` (`--font-mono`) for account IDs and transaction references.
- Fixed rem scale: `0.75rem` caption, `0.8125rem` secondary, `0.875rem` body/table, `1rem` section heading, `1.25rem` page/KPI display.
- Numbers in tables and KPIs use `font-variant-numeric: tabular-nums` and right alignment in tables.

## 3. Spacing, shape, elevation
- Base spacing multiples of `4px` (`0.25rem`).
- Controls: `8px` radius; panels/cards: `10px` radius with `1px solid var(--line)`.
- Prefer spacing and dividers over nested cards.
- Touch targets at least `44px` height on mobile (`<= 640px`).

## 4. Components
| Component | Rules |
|---|---|
| `ScoreBadge` | Shows number plus label "Priority", never colour alone; reasons list sits next to it; tokens only |
| `SimulatedTag` | Uses `--sim` / `--sim-bg`; present on every simulated value; readable in both themes |
| Buttons | One primary per view/section; primary uses `--acc`; disabled state is visible |
| Forms | Visible `<label>`s, inline validation, clear success and error states |
| Tables | Header row, hover and keyboard focus states, sort, filter, search, empty state, right-aligned numbers |
| `FieldMap` | Paired with a text list of the same recorded visits and cases |
| `ActivityFeed` | Polite live region (`aria-live="polite"`); no personal data; does not steal focus |
| Offline banner | Shows "Offline - N changes queued"; per-case queued items show a "Queued" badge |

## 5. Required states
Loading, empty, error, offline, success, disabled — implemented with clear copy across views.

## 6. Motion
- Short state transitions (`150ms`) only; respect `prefers-reduced-motion`.

## 7. Surface modes
- **Operate:** agent, manager, executive screens (`Login`, `Worklist`, `CaseDetail`, `Dashboard`, `AuditPanel`, `SentimentPanel`).
- **Read:** borrower pay page (`PayView`).

## 8. Accessibility floor
Contrast >= 4.5:1 text and >= 3:1 UI borders, visible `:focus-visible` outline, full keyboard path, labelled inputs, `aria-live` for errors and live events, 360px layout without horizontal scroll.
