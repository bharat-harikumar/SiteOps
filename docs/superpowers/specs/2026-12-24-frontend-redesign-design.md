# Frontend redesign: design

Date: 2026-12-24 · Owner: Bharat Harikumar · Size: project · Status: approved 2026-12-24
Prototype (15 screens, phone and larger, light and dark): https://claude.ai/artifact/94m3dcDBnoRqDE2r74rCj6
Plan: `../plans/2026-12-24-frontend-redesign.md` · Measured against `origin/main` at `0951e6a`

## Why

The current UI looks machine-made, is dark only, and is hard to read outdoors. Site supervisors use it on
phones, in sun, on weak signal. The redesign gives SiteOps one recognisable look, adds light mode, and must
leave the installed app faster and safer than it is today.

## Goals

- Every screen in the chosen look, on phone and larger screens, in light and dark.
- Smaller and faster than today: see Budgets.
- No loss of behaviour: every action, permission, validation rule and offline guarantee stays.

## Hard limits

- **No backend change.** `app/api/`, `proxy.ts`, `drizzle.config.ts` and `scripts/db-apply.mts` are not edited. Inside
  `lib/`, only `ui`, `pwa`, `nav`, `client`, `analytics` and `hooks` may change, because the API imports the rest.
  **One approved exception (owner, 2026-12-24):** a read-only `GET /api/dashboard/daily-spend` with its own query file, for the
  Home tile. No other query, endpoint or column. A script checks this on every task.
- **No new dependency.** One is removed (`motion`).
- No images or illustrations. Emoji only beside its text label, never as the icon or the word. Nothing cartoonish.
- A scale or chart appears only when each mark means something.

## The look

| Part | Choice |
|---|---|
| Colour | Graphite and honey |
| Surface | Slight neumorphic: near page tone, light edge one side, soft shadow the other |
| Home top / Site top | Column tile / dial |
| Lists | Raised rows |
| Menu | Dock on phones, icon rail from 1024px |
| Type | Outfit, weights 400 to 600 |
| Icons | lucide, 20px, 1.7 stroke, on a tinted tile |
| Counting | Numbered slider plus − / + plus typing |
| Shape | Card radius 20px, spacing 15px |

### Colour tokens

| Token | Light | Dark | Used for |
|---|---|---|---|
| `page` | `#e6e6e3` | `#181b1d` | Page |
| `card` (gradient start) | `#f2f2ef` | `#252a2c` | Raised surface |
| `card-low` (gradient end) | `#ebebe8` | `#1f2325` | Raised surface |
| `well` | `#dededa` | `#141718` | Fields, tracks |
| `ink` | `#1f2427` | `#f3f1ec` | Text |
| `ink-muted` | `#50575a` | `#b0b5b6` | Secondary text |
| `line` | `#1f24271c` | `#f3f1ec1c` | Dividers |
| `field-line` | `#767c7f` | `#6f777b` | Field and control outline |
| `accent` / `accent-edge` / `on-accent` | `#23292d` / `#171b1e` / `#ffffff` | `#f0b56b` / `#dfa052` / `#291a05` | Main button |
| `accent-text` / `accent-soft` | `#824506` / `#ecdcc4` | `#f3c284` / `#41372a` | Links, icon tiles |
| `viz` | `#c97420` | `#f0b56b` | Charts, slider, active dot |
| `tile` / `tile-edge` / `on-tile` / `tile-viz` | `#23292d` / `#171b1e` / `#f6f3ed` / `#f0a64f` | `#343c40` / `#282f32` / `#f6f3ed` / `#f0a64f` | The one dark tile per screen |
| `danger` / `danger-soft` | `#a8322a` / `#f0d9d5` | `#ff9d8f` / `#472a28` | Errors, delete |
| `warning` / `warning-soft` | `#6d4b00` / `#efe2c4` | `#f0c873` / `#40351f` | Pending |

Text on every surface is at least 4.5:1 (lowest: danger on `well`, 4.93). Like the prototype,
light `viz` is a little under 3:1 (2.8 on the page) and fields have no outline: a figure or word always stands
beside a mark, and the outline appears under `prefers-contrast: more`.

### Surfaces

Four recipes, defined once in CSS and never written in a component:
`raised` (cards), `raised-sm` (rows, buttons), `sunken` (fields, tracks), `solid` (main button and tile).
Shadows: light `-4px -4px 9px #ffffffe6, 4px 6px 13px #4b483f33`; small `-2px -2px 4px, 2px 3px 7px`;
sunken `inset 3px 3px 7px, inset -3px -3px 7px`; dark uses `#ffffff0e` and `#00000073`.
Every raised surface also has a 1px outline (`#0000000a` light, `#ffffff0d` dark). Under
`forced-colors` or `prefers-contrast: more` shadows are dropped and outlines become solid.

### Type

Outfit covers digits and aligned figures but **has no ₹**. A 728-byte Figtree ₹ (OFL) is self-hosted for that one
character, so amounts never mix with the phone's system font. Floor 13px. Fields 16px. Money uses aligned figures.

## Where the design meets the real data

The prototype used sample data. With no backend change, these parts use what the app already loads:

| Prototype | Real source today | What ships |
|---|---|---|
| Home tile: spent per day, all sites | New read-only endpoint `daily-spend` | Today's spend and one column per day for the last 7 days, across the active sites the user may see. Overtime included, as in every site total |
| Home site pass: people, tools, budget | People and tools: none | People this week's day, tools at the site and budget used, from calls that already exist, loaded after first paint |
| Site: people this week | Existing labour entries list | Loaded only when scrolled near. Hidden if the 200-row cap is hit, offline with no copy, or on error |
| Site: cost by stage | Loaded only on the Work stages page | A link row on Site; the split is on Work stages |
| Entries: crew dials | Loaded only on the work-type page | Dials on the work-type page, where the target is edited |
| Entry total | Excludes overtime | Stays excluded; overtime shown on its own line |
| Analytics: total, per day | Counts by type | Worked out from those counts |
| Tools heading "Tools" | Tests and users knew "Company Tools" | "Tools", as in the artifact |

## Behaviour that must survive

- Hide amounts: every rupee figure stays inside `<Amount>`; masking applies only in an admin's shell, before first paint.
- Offline: saving without signal never worked before this project. Now a new entry or transfer is kept on the phone, says so, and is sent only as the person who made it (plan Task 35). It survives the update. Caches are cleared when the user changes.
- Back gesture closes the top overlay. Focus is trapped and returned. Delete confirms focus Cancel.
- Double submit cannot save twice (idempotency keys). Tool moves are never replayed.
- Role gates stay on the server. The UI hides, it never authorises.
- Every accessible name used by the browser tests.

## Theme

Preference is `dark` (default, so nobody's app changes theme by itself), `light` or `system`, stored per device under `siteops:theme`. A static inline
script sets `data-theme` before first paint, next to the existing hide-amounts script. Storage blocked or value
unknown means `dark`. With `system` chosen, the page follows live system changes. Other open tabs follow too.
The phone's status bar area is painted graphite in both themes, because iOS always draws white status text there.

## Budgets

Measured on a production build, gzipped, per page.

| | Today | Limit |
|---|---|---|
| Home JS | 292 KB | 210 KB |
| Sign-in JS | 258 KB | 225 KB |
| Heaviest page (work-type) JS | 337 KB | 270 KB |
| CSS | 17.3 KB | 17.3 KB |
| Preloaded font | 48 KB | 34 KB |

Field targets at the 75th percentile: LCP 2.5s, INP 200ms, CLS 0.1. No animated shadow, blur or layout property.
The saving comes from two libraries loaded on every page: Supabase client (about 62 KB) and `motion` (about 38 KB).
Sign-in, Profile, change password and live feed use the Supabase client themselves, so they save only the second.

## Approaches

1. **Token layer first, then rebuild by screen on one integration branch (chosen).** The colour layer goes to `main`
   with no visible change, so other work does not conflict. The look lands on `feat/redesign` and ships once.
2. **Restyle screens straight on `main`.** Smaller branches, but users would see a half-old, half-new app for weeks.
3. **A second UI behind a switch.** Safest to undo, but two copies of 97 client files, both shipped to phones. Fails the budget.

Undo is one step: roll back the deployment, since no data shape changes.

## Not included

New features, the Android client, backend performance, and enforcing the CSP
(it stays report-only, as recorded in `lib/security/headers.ts`).

## Decisions made (owner, 2026-12-24)

1. Home tile shows spend per day, through one new read-only endpoint.
2. A new graphite app icon. The owner supplies the artwork; the blue S stays until it arrives.
3. First open after the update stays dark until the person changes it.
4. Built with Opus 5.6 for foundation, offline, speed, security and all reviews; Sonnet 5.6 for the simpler screens.
