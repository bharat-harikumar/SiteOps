# Frontend redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move every SiteOps screen to the approved Graphite and honey look, in light and dark, and end with a faster, lighter installed app and no backend change.

**Architecture:** Three layers, each knowing only the one below: CSS tokens and surface recipes, then `components/ui` primitives, then feature components and routes. Colours, shadows and animation live only in the bottom two layers, and a test enforces it. Foundation comes first and is invisible, so it can be released to `main` on its own; the look is built on `feat/redesign` and released once.

**Tech Stack:** Next.js 16.3 App Router, React 19, Tailwind v4, Serwist, SWR, Vitest (node), Playwright. No new dependency; `motion` is removed.

**Spec:** `docs/superpowers/specs/2026-12-24-frontend-redesign-design.md` · **Prototype:** https://claude.ai/artifact/94m3dcDBnoRqDE2r74rCj6

## Global Constraints

- **Do not edit** `app/api/**`, `proxy.ts`, `drizzle.config.ts`, `scripts/db-apply.mts`, or anything in `lib/` **except** `lib/{ui,pwa,nav,client,analytics,hooks}/**`. The API imports the other `lib` folders, including `catalog`, `http`, `utils`, `types` and `cache`. `page.tsx` server files may change props and markup, never add a query. `npm run gate` fails otherwise. **Only exception, approved by the owner:** `app/api/dashboard/daily-spend/**` and `lib/db/queries/dailySpend.ts` with its test (Task 34).
- **Never run tests or a build against the shared database.** `.env.local` points at production. Use `npm run gate`, which overrides `DATABASE_URL` with a dead local address.
- No new dependency. Read the matching guide in `node_modules/next/dist/docs/` before using a Next API.
- Token names and values: exactly the spec's Colour tokens table. No hex, no Tailwind palette class (`slate-*`, `blue-*`, `white/5`…), no `shadow-*` outside `app/styles/`.
- Theme is `html[data-theme]`, not `light-dark()`, which Safari 16.4 to 17.4 does not support.
- Every rupee figure is inside `<Amount>`, except in `components/logs/` forms.
- Text at least 13px; fields 16px; touch targets 44px with 8px between them.
- Animate only `opacity` and `transform`, 120 to 200ms, `cubic-bezier(0.22,1,0.36,1)`. Never a shadow, blur, size or position.
- `hover:` styles only as Tailwind's `hover:` variant (already limited to devices that hover). Press feedback is `active:`.
- No images or illustrations. Emoji only beside a text label.
- Keep all visible names used by `e2e/**`: "Company Tools", "items total", "Search company tools", "Locations & stock actions", "Return to godown", "Receive from godown", "Transfer", "Movement history", "Close movement", "Review updated stock", "Try again", "Can't reach SiteOps", "Sign in".
- Commits carry the author's name only, with no tool attribution.
- **The original UI stays recoverable** (owner, 2026-12-24). It is kept whole and runnable as tag `original-ui-2026-12` and branch `archive/original-ui`. No commented-out copies in the code. Shared old files (`ModalShell`, `motion.tsx`, `icons.tsx`, the PNG icons, the old CSS classes) and the `motion` package stay in place, unused, until the owner approves Task 30.
- **Usage:** tasks are built inline. A subagent is used only for tasks that run on a different model (Sonnet).

## Review Focus

1. **Offline entries waiting during the update.** They must still send once, and not be cleared with the old caches. Pinned in Task 35.
2. **First offline open after the update.** An old cached page must not appear without its styles. Pinned in Task 6.
3. **Storage blocked, or an unknown saved theme.** The page stays dark and nothing throws. Pinned in Task 4.
4. **Long real data:** a 60-letter site name, ₹12,34,56,789, zero sites, 200 entries, at 320px wide and 200% text. Pinned in Tasks 2 and 29.
5. **Shared phone:** a different person signs in; none of the last person's pages show. Pinned in Task 27.

## Skills by phase

Each task names its own skills; invoke them before starting it. The common ones:

| When | Skill |
|---|---|
| Every task with logic | `superpowers:test-driven-development` |
| Every screen or component | `agent-skills:frontend-ui-engineering`, then `mobile-native` |
| Module interfaces | `codebase-design` |
| Speed work | `agent-skills:performance-optimization` |
| Theme script, caches, sign-in | `agent-skills:security-and-hardening` |
| Look check at the end of a phase | `impeccable` (audit), `unslop` |
| Before saying "done" | `superpowers:verification-before-completion` |
| End of each phase | `code-review` |

## File structure

```
app/styles/tokens.css        values per theme, and nothing else
app/styles/theme.css         @theme inline: tokens as Tailwind names
app/styles/surfaces.css      raised, raised-sm, sunken, solid, tile + contrast fallbacks
app/styles/motion.css        enter/exit keyframes for page, sheet, menu
app/globals.css              imports the four, base rules, hide-amounts rules
app/fonts/rupee.woff2        one glyph (Figtree ₹, OFL text beside it)
lib/ui/theme.ts              preference, resolve, apply, boot script, store
lib/ui/scale.ts              pure maths for the slider and charts
lib/ui/usePresence.ts        keeps an overlay mounted for its exit
lib/pwa/chunkError.ts        detect a missing-file error, reload once
components/ui/               Button Surface Field ListRow StatusTag Segmented Sheet CountInput
components/ui/marks/         Dial CapsuleBars TapeScale ProgressBar StackBar
components/ui/               (restyled) Select DatePicker Checkbox Toggle Amount page-primitives
```

Feature folders keep their names. `components/ui/motion.tsx`, `components/constants/icons.tsx` and the four PNG type icons are deleted at the end.

## The screen recipe

Tasks 12 to 25 all follow this, so they list only what differs.

1. Add the screen's assertions to `e2e/screens.spec.ts`; run; see them fail.
2. Keep data loading, handlers, validation and copy as they are. Replace markup with primitives. Split a file over 300 lines by moving presentational parts into sibling files; no logic moves.
3. Cover each state the screen has today: loading, empty, filled, error, saving, no permission. `loading.tsx` uses `Skeleton` blocks at the final sizes, so nothing jumps.
4. Phone is one column with the dock. From 1024px use two columns as in the prototype.
5. Check in light and dark at 320, 390, 1024 and 1440px.
6. `npm run gate`, then commit `feat(ui): <screen> in the new look`.

---

# Phase 0: Safety net

### Task 1: Gate, frontend-only check and size budget

**Skill:** `superpowers:test-driven-development`

**Files:** Create `scripts/gate.mjs`, `scripts/lib/frontendOnly.mjs`, `scripts/bundle-size.mjs`, `scripts/bundle-budget.json`, `tests/scripts/frontend-only.test.ts` · Modify `package.json` (scripts only)

**Interfaces — Produces:** `isProtected(path: string): boolean`; `npm run gate`; `npm run gate:build`.

- [ ] Step 0: Bring local `main` up to `origin/main` (it is 14 commits behind): `git pull --ff-only`. If untracked files block it, stop and ask.
- [ ] Step 1: Write the failing test:

```ts
test.each(["app/api/sites/route.ts", "lib/db/schema.ts", "lib/catalog/review.ts", "lib/http/request.ts", "lib/utils/formatDate.ts", "lib/brand-new-folder/x.ts", "proxy.ts", "app/api/dashboard/route.ts", "lib/db/queries/entries.ts"])(
  "%s is protected", (p) => expect(isProtected(p)).toBe(true));
test.each(["app/app/dashboard/page.tsx", "lib/ui/theme.ts", "lib/pwa/userCaches.ts", "app/sw.ts", "components/tools/ToolRow.tsx", "app/api/dashboard/daily-spend/route.ts", "lib/db/queries/dailySpend.ts", "lib/db/queries/dailySpend.test.ts"])(
  "%s may change", (p) => expect(isProtected(p)).toBe(false));
```

- [ ] Step 2: `npx vitest --run tests/scripts/frontend-only.test.ts` → FAIL, module not found.
- [ ] Step 3: Implement. `gate.mjs` runs these **at the same time** and fails if any fails: `npm run lint`; Vitest in three shards with `DATABASE_URL=postgres://x:x@127.0.0.1:1/x` and `--exclude lib/tools/query.test.ts` (it needs the disposable database); `git diff --name-only origin/main...HEAD` plus uncommitted files through `isProtected`; `git diff --check`.
- [ ] Step 4: `bundle-size.mjs` reads each `page_client-reference-manifest.js` and `build-manifest.json` in `.next`, sums gzipped JS per route, and compares with `bundle-budget.json`. Start the file at today's sizes: dashboard 292, sign-in 258, work-type page 337, CSS 17.3 (KB). `gate:build` copies the tracked `public/sw.js` aside, runs `npm run build` and this script, then puts the copy back, because every build rewrites that file and it must not end up in commits.
- [ ] Step 5: `npm run gate` → all pass (about 1,238 passed, the database suites skipped). `npm run gate:build` → every route within budget.
- [ ] Step 6: Commit `chore: frontend gate and size budget`.

### Task 2: Browser checks for every screen, before anything changes

**Skill:** `superpowers:test-driven-development`

**Files:** Create `e2e/screens.spec.ts` · Modify `e2e/tools.config.ts`, `e2e/fixtures/tools.ts`. In the config, the match list adds the new file in the dev branch

**Interfaces — Consumes:** the `tools` fixture. **Produces:** `checkScreen(page, path, heading)`, used by every screen task.

- [ ] Step 1: Write `checkScreen`: open the path, expect the heading, then assert `document.documentElement.scrollWidth <= innerWidth`, no `console.error`, and no visible button, link or field under 44px tall except inline text links.
- [ ] Step 2: One test per route, for Admin and Supervisor, at 390px and 1440px: `/auth/sign-in`, `/~offline`, and under `/app`: `dashboard`, `sites/new`, `sites/:id`, `sites/:id/stages`, `sites/:id/tools`, `sites/:id/operations/{all,labour,material,machinery,expense,incident}`, `sites/:id/operations/labour/:category`, `logs/new`, `logs/new/:categoryId` for each type, `logs/:entryId`, `transfers/new`, `requests/{resource,field}`, `tools`, `notifications`, `profile`, `admin/{approvals,users,catalog,expenses,analytics,live-feed,data}`. Supervisors must get "not found" on `/app/tools` and the admin pages.
- [ ] Step 3: Extend the fixture (disposable database only) with one catalog category per type and a `seedLabour(siteId, count)` helper. Add the long-data case at 320px: rename the fixture site to 60 characters with no spaces and set budget to 123456789.
- [ ] Step 4: Run with the disposable database: `SITEOPS_SCRATCH_DB_URL=… npx playwright test -c e2e/tools.config.ts screens`. Mark today's real failures with `test.fixme` and the reason. Each screen task removes its own.
- [ ] Step 5: Commit `test(e2e): characterise every screen`.

---

# Phase 1: Foundation

All work is committed on `feat/redesign`. Tasks 1 to 4 and Step 1 of Task 6 come first and change nothing visible; the branch `chore/redesign-foundation` marks that point, so the owner can release it before the redesign. Do Step 1 of Task 6 straight after Task 4.

### Task 3: Tokens with no visible change

**Skill:** `codebase-design`

**Files:** Create `app/styles/tokens.css`, `app/styles/theme.css`, `tests/ui/tokens.test.ts` · Modify `app/globals.css`

**Interfaces — Produces:** Tailwind names `page card card-low well ink ink-muted line field-line accent accent-edge on-accent accent-text accent-soft viz tile tile-edge on-tile tile-viz danger danger-soft warning warning-soft`, as `bg-*`, `text-*`, `border-*`.

- [ ] Step 1: Write the failing test. It parses `tokens.css`, computes WCAG contrast and asserts, for **both** themes:

```ts
const SURFACES = ["page", "card", "card-low", "well"];
for (const s of SURFACES) {
  for (const t of ["ink", "ink-muted", "accent-text", "danger", "warning"]) atLeast(t, s, 4.5);
  for (const t of ["viz", "field-line"]) atLeast(t, s, 3);
}
atLeast("on-accent", "accent", 4.5); atLeast("on-accent", "accent-edge", 4.5);
atLeast("accent-text", "accent-soft", 4.5); atLeast("on-tile", "tile", 4.5); atLeast("tile-viz", "tile", 3);
```

- [ ] Step 2: Run → FAIL. Then add `tokens.css`: `:root, [data-theme="dark"] {…}` and `[data-theme="light"] {…}`, each with its `color-scheme`. Dark is the default, also without script.
- [ ] Step 3: `theme.css` maps them with `@theme inline`. Leave every old colour in `globals.css` in place. The hide-amounts rules stay in `globals.css`: `tests/ui/privacy-scope.test.ts` reads them there.
- [ ] Step 4: Test passes; the app looks identical, since nothing uses the names yet. Commit `feat(ui): colour tokens for light and dark`.

### Task 4: Theme preference

**Skill:** `agent-skills:security-and-hardening`, `superpowers:test-driven-development`

**Files:** Create `lib/ui/theme.ts`, `lib/ui/useTheme.ts`, `lib/ui/theme.test.ts` · Modify `app/layout.tsx`

**Interfaces — Produces** (same shape as `lib/ui/privacy.ts`):

```ts
export type ThemePreference = "system" | "light" | "dark";
export type Theme = "light" | "dark";
export const THEME_KEY = "siteops:theme";
export const STATUS_BAR_COLOR = "#23292d";
export function readThemePreference(storage: Pick<Storage, "getItem"> | null | undefined): ThemePreference;
export function resolveTheme(pref: ThemePreference, prefersDark: boolean): Theme;
export function setThemePreference(pref: ThemePreference): void; // stores, applies, notifies
export function subscribeTheme(listener: () => void): () => void; // also storage + matchMedia
export const THEME_BOOT_SCRIPT: string;
export function useTheme(): { preference: ThemePreference; theme: Theme; setPreference(p: ThemePreference): void };
```

- [ ] Step 1: Failing tests: nothing saved → `"dark"`; storage that throws → `"dark"`; saved `"purple"` → `"dark"`; saved `"system"` → `"system"`; `resolveTheme("system", true)` → `"dark"`; `resolveTheme("light", true)` → `"light"`; setting any preference stores it; the boot script contains only constants, runs in `new Function` against a fake document, sets `data-theme`, and does not throw when `localStorage` does.
- [ ] Step 2: Implement. The server snapshot in `useTheme` is `dark`/`dark`, so hydration matches.
- [ ] Step 3: In `layout.tsx`, put `THEME_BOOT_SCRIPT` in the same `<script>` as `HIDE_VALUES_BOOT_SCRIPT`. `<html>` already has `suppressHydrationWarning`. With nothing saved the theme is dark, so today's app does not change.
- [ ] Step 4: Gate, commit `feat(ui): theme preference applied before first paint`.

### Task 5: Outfit, with a rupee sign

**Skill:** `agent-skills:performance-optimization`

**Files:** Create `app/fonts/rupee.woff2`, `app/fonts/OFL.txt`, `app/fonts/index.ts`, `tests/ui/fonts.test.ts` · Modify `app/layout.tsx`, `app/globals.css`

- [ ] Step 1: Failing test: `rupee.woff2` exists and is under 1.5 KB; `layout.tsx` has no `Inter`; `globals.css` lists the rupee font **before** Outfit.
- [ ] Step 2: Save the Figtree 600 subset for U+20B9 (`https://fonts.googleapis.com/css2?family=Figtree:wght@600&text=₹`, 728 bytes) with its licence.
- [ ] Step 3: `Outfit({ subsets: ["latin"], display: "swap", variable: "--font-outfit" })` from `next/font/google`. Load the glyph with `next/font/local`, `weight: "400 700"`, `declarations: [{ prop: "unicode-range", value: "U+20B9" }]`, `preload: true`. `--font-sans: var(--font-rupee), var(--font-outfit), system-ui, sans-serif`.
- [ ] Step 4: Add `.num { font-variant-numeric: tabular-nums lining-nums }` for amounts. Build: preloaded fonts total under 34 KB. Commit.

### Task 6: PWA chrome, update safety and offline page

**Skill:** `mobile-native`, `agent-skills:security-and-hardening`

**Files:** Modify `app/layout.tsx`, `app/sw.ts`, `lib/pwa/userCaches.ts`, `lib/pwa/userCaches.test.ts`, `public/manifest.json`, `app/~offline/page.tsx`, `components/pwa/OfflineRetry.tsx`, `e2e/pwa-resilience.spec.ts`

**Interfaces — Produces:** `isUserDataCache(name: string): boolean`; `clearUserData(): Promise<void>`; `PAGE_CACHE = "siteops-pages-v2"`.

- [ ] Step 1 (**done straight after Task 4, released before the redesign**): clear by rule, not by list. Failing test: `isUserDataCache` is true for `siteops-pages-v1`, `siteops-pages-v2`, `siteops-api-v1` and every name in `USER_DATA_CACHES`, and false for `siteops-meta-v1` and `static-js-assets`. Use `clearUserData()` in `app/sw.ts` and `app/providers.tsx`. Without this, rolling back would leave the new page cache on phones, where the old sign-out does not know its name.
- [ ] Step 2: Failing browser test: seed `siteops-pages-v1` and one queued entry; activate the worker; the cache is gone, the queued entry is still there and sends once when back online.
- [ ] Step 3: On `activate`, if `siteops-pages-v1` exists, delete it with `pages`, `pages-rsc` and `pages-rsc-prefetch`. A worker updates only while online, so the next visits fill the new cache. Update the cache names in `e2e/pwa-resilience.spec.ts`. Never touch the `siteops-write-sync` queue or `siteops-meta-v1`.
- [ ] Step 4: `themeColor` and the manifest's `theme_color`/`background_color` become `#23292d`. Keep `black-translucent`. Paint the safe-area strip with `body::before`: fixed, top 0, height `env(safe-area-inset-top)`, `#23292d`, above the header.
- [ ] Step 5: Add `interactiveWidget: "resizes-content"` to `viewport`. In base CSS: `overscroll-behavior: none` on `html`, `touch-action: manipulation` and no text selection on controls only, `-webkit-text-size-adjust: 100%`.
- [ ] Step 6: Offline page in the new look, keeping its heading and "Try again". Gate, production browser run, commit.

### Task 7: Surfaces and basic controls

**Skill:** `agent-skills:frontend-ui-engineering`, `codebase-design`

**Files:** Create `app/styles/surfaces.css`, `components/ui/{Button,Surface,Field,ListRow,StatusTag,Segmented}.tsx`, `components/ui/primitives.test.ts` · Modify `components/ui/page-primitives.tsx`

**Interfaces — Produces:**

```ts
Button(props: ComponentProps<"button"> & { variant?: "solid" | "raised" | "danger"; size?: "md" | "sm"; loading?: boolean; icon?: LucideIcon })
ButtonLink(props: ComponentProps<typeof Link> & { variant?; size?; icon? })
IconButton(props: ComponentProps<"button"> & { label: string; icon: LucideIcon; tone?: "default" | "danger"; badge?: boolean })
Card, Tile(props: { children; className?; as?: "section" | "div" | "article" })
IconTile({ icon: LucideIcon })            TypeIcon({ type: EntryType })
Field({ id, label, required?, error?, hint?, children })   TextInput   TextArea
ListRow({ title, subtitle?, leading?, value?, status?, href?, onClick?, actions?, highlighted? })
StatusTag({ tone: "active" | "blocked" | "pending" | "done", children })
Segmented<T extends string>({ label, value, onChange, options: { value: T; label: string }[] })
PageStack, PageHeading, EmptyState({ title, hint?, action? }), ErrorNotice({ message, onRetry? }), Skeleton({ className })
```

- [ ] Step 1: Failing render tests (as in `LabourCostFields.test.ts`): `Button loading` is disabled and `aria-busy`; `IconButton` has `aria-label` and `h-11 w-11` or larger; `Field error` gives the message `role="alert"` and an id that `aria-describedby` points at; `ListRow` with both `href` and `actions` never nests a button in a link; `StatusTag` always has a text label, not only a dot; `Segmented` marks one option `aria-pressed="true"`.
- [ ] Step 2: Implement. `surfaces.css` holds the spec's recipes in `@layer components`. Under `forced-colors: active` or `prefers-contrast: more`: no shadow, 1px solid `field-line`. Fields always have the `field-line` outline.
- [ ] Step 3: `raised-sm` is the only recipe allowed on repeated rows; add that as a comment and use it in `ListRow`.
- [ ] Step 4: Gate, commit.

### Task 8: One sheet for every overlay

**Skill:** `codebase-design`, `apple-design`

**Files:** Create `components/ui/Sheet.tsx`, `lib/ui/usePresence.ts`, `lib/ui/usePresence.test.ts`, `app/styles/motion.css`, `tests/ui/sheet.test.ts` · Modify `lib/ui/confirm.tsx`

**Interfaces — Produces:**

```ts
Sheet({ open, onClose, title, titleId?, placement?: "bottom" | "center" | "side" | "full", layer?: "overlay" | "modal" | "confirm", navigatingRef?, footer?, children })
usePresence(open: boolean, exitMs: number): { mounted: boolean; state: "open" | "closing" }
```

- [ ] Step 1: Failing tests: presence stays mounted for `exitMs` after close and cancels if reopened; `Sheet` renders `role="dialog"`, `aria-modal`, and `aria-labelledby` on its title; `confirmDialog({ tone: "danger" })` still focuses Cancel.
- [ ] Step 2: Implement `Sheet` over the existing `useBackDismiss`, `useFocusTrap` and `lockBodyScroll`, with a portal and the `--z-*` scale. `bottom` becomes `center` from 640px. Max height `min(85dvh, 100dvh - env(safe-area-inset-top) - 24px)`, inner scroll with `overscroll-behavior: contain`, footer padded by the safe area and always visible above the keyboard.
- [ ] Step 3: Reduced motion: `exitMs` is 0. A `transitionend` that never fires cannot leave the sheet stuck, because the timer decides.
- [ ] Step 4: Rebuild `ConfirmHost` on `Sheet`, removing its forced capitals. It gains back-gesture dismissal, which it lacks today and which must answer `false`. `confirmDialog(options): Promise<boolean>` is unchanged. A second call while one is open resolves the first as `false` instead of leaving it pending; add that test.
- [ ] Step 5: Gate, commit. `ModalShell` stays until its 12 callers have moved.

### Task 9: Pickers and switches

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`

**Files:** Modify `components/ui/{Select,DatePicker,Checkbox,Toggle}.tsx`, `components/logs/{SubcategoryCombobox,UnitSelect}.tsx`, `components/operations/{DateFilterField,FilterPanel}.tsx`

- [ ] Step 1: Failing tests: calendar day buttons and the month arrows are at least 44px (arrows are 36px today); a selected day differs by shape and weight, not colour alone.
- [ ] Step 2: Restyle with tokens; use `Sheet` for the phone version of `Select`. Props, keyboard behaviour and hidden form inputs stay the same, so no caller changes.
- [ ] Step 3: `npm run gate` (includes `selectNav.test.ts` and the native-controls fence). Commit.

### Task 10: Charts and the counter

**Skill:** `dataviz`, `superpowers:test-driven-development`

**Files:** Create `lib/ui/scale.ts`, `lib/ui/scale.test.ts`, `components/ui/marks/{Dial,CapsuleBars,TapeScale,ProgressBar,StackBar}.tsx`, `components/ui/CountInput.tsx`, `components/ui/marks/marks.test.ts`

**Interfaces — Produces:**

```ts
countScale(value: number, floor?: 20 | 100): { max: number; step: number; labels: number[] }
clampPercent(value: number | null | undefined): number        // 0..100, NaN and null become 0
Dial({ percent, label, value, caption? })   ProgressBar({ percent, label })   TapeScale({ percent, label })
CapsuleBars({ items: { key; label; value: number; display: ReactNode; current?: boolean }[]; max?; label })
StackBar({ parts: { key; label; value: number }[]; label })
CountInput({ id, label, value: string, onChange(next: string): void, rules: { min: number; max?: number; step: number; required?: boolean }, slider?: boolean, floor?: 20 | 100 })
```

- [ ] Step 1: Failing tests:

```ts
expect(countScale(4)).toEqual({ max: 20, step: 1, labels: [0, 5, 10, 15, 20] });
expect(countScale(35)).toEqual({ max: 40, step: 1, labels: [0, 10, 20, 30, 40] });
expect(countScale(40, 100)).toEqual({ max: 100, step: 5, labels: [0, 25, 50, 75, 100] });
expect(countScale(9999).max).toBe(10000);
expect(clampPercent(140)).toBe(100);
expect(clampPercent(null)).toBe(0);
```

  Also: a dial at 140% says "140%" in text while the arc stops at full; `StackBar` with all zeros renders an empty track and no `NaN`; each mark has `role="img"` and a sentence label.
- [ ] Step 2: Implement. Ticks are one CSS gradient sized from `step`, not one element per mark. The filled part uses `clip-path`. Widths and arcs are set by inline style, which the current CSP allows.
- [ ] Step 3: `CountInput` keeps **strings**, like the form state today, so an empty field stays empty and never becomes 0. `rules` go onto the `<input>` unchanged, since `LabourCostFields.test.ts` checks `min`, `max`, `step` and `required`. − at `min` and + at `max` are disabled; split counts have no `max`, so + never is. Typing `3.5` or `-2` is left for the existing validator to report. The slider hides when the value is not a whole number or is above 1000.
- [ ] Step 4: While dragging, the number and slider update from local state; the parent gets the value in `startTransition`, so the long form does not redraw on every step. Gate, commit.

---

# Phase 2: Shell

### Task 11: Header, dock, rail and page change

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`

**Files:** Modify `components/app-shell/{AppShell,AppHeader,AppFooterNav,AdminTabNav}.tsx`, `app/app/template.tsx`, `app/globals.css`, every `loading.tsx`, `tests/ui/touch-targets.test.ts`

**Interfaces — Consumes:** `IconButton`, `Skeleton`. **Produces:** the page area: `<main>` with bottom space for the dock, `lg:` left space for the rail.

- [ ] Step 1: Update the fence first: assert the header uses `IconButton` for back, search, bell and profile, in place of the old class strings. See it fail.
- [ ] Step 2: Build. The dock and the rail are one `<nav>` moved by CSS, so there is one set of links and no layout jump. The + is a link with the label "New log". Admin sees Admin; Supervisor sees Profile, through `can()` as today.
- [ ] Step 3: Keep the chevron logic (`logicalParent`, `parentIsBehind`), `useNavStack`, Cmd/Ctrl-K, the unread seed, and `data-privacy-scope` exactly.
- [ ] Step 4: The dock is solid, not see-through, and hides when a text field is focused on a touch device, so it never sits on the keyboard. Page change becomes a 120ms CSS fade; delete the `PageTransition` import.
- [ ] Step 5: Gate, `screens` run, commit.

---

# Phase 3: Screens (each follows the screen recipe)

### Task 34: Daily spend endpoint (runs before Task 12)

**Skill:** `superpowers:test-driven-development`, `database-reviewer`, `agent-skills:security-and-hardening`

**Files:** Create `lib/db/queries/dailySpend.ts`, `lib/db/queries/dailySpend.test.ts`, `app/api/dashboard/daily-spend/route.ts`, `app/api/dashboard/daily-spend/route.test.ts`

**Interfaces — Produces:** `GET /api/dashboard/daily-spend?to=yyyy-mm-dd` → `DailySpend = { days: { date: string; spend: number }[] }`, always 7 days ending at `to`, oldest first, 0 for empty days. `dailySpend(executor, user: { id: string; role: string }, to: string): Promise<DailySpend>`.

- [ ] Step 1: Failing route tests, mocked like the neighbouring route tests: no session → 401 and no query; missing `to`, `2026-02-30`, `24-12-2026` and an injection string → 400 and no query; valid → 200 with the query's result.
- [ ] Step 2: Failing database test (`describeDb`, `withRollback`): the total equals the sum of `siteOperationSummary(...).{labour,material,machinery,expense}.todaySpend` for the same day (so overtime is included, as in every site total); archived and deleted sites excluded; a supervisor never gets another supervisor's sites; an admin gets all; entries on day 8 excluded.
- [ ] Step 3: Implement as **one** read: four grouped sums joined to the allowed sites, over `date between`. Reuse `labourSpendSumExpr`, `withStatementTimeout`, `requireSiteAccess`, `withApi`. The role rule matches `getDashboardData`. No schema change, index, migration or write. Use the existing `(site_id, date)` indexes; confirm with `EXPLAIN` on the disposable database.
- [ ] Step 4: Gate and the database test on the disposable database. Commit `feat(dashboard): read-only daily spend for the Home tile`.

### Task 12: Home

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`, `superpowers:test-driven-development`, `dataviz`

**Files:** Modify `app/app/dashboard/*.tsx`, `components/tools/ToolSummaryTile.tsx` · Create `app/app/dashboard/{homeView.ts,homeView.test.ts,DailySpendTile.tsx,LatestSitePass.tsx}`

**Interfaces — Produces:** `spendColumns(days: DailySpend["days"], todayLocal: string)`: the props for `CapsuleBars`, today marked `current`; `passFacts(summary, budget: string | null): { entriesToday: number; spentToday: number; budgetUsed: number | null }`.

- [ ] Tests: all days zero → an empty track and ₹0, no `NaN`; no sites → no request, and an "Add your first site" action only when `can(role, "site:create")`; `currentProgress: null` → 0%; budget `null`, `"0"` → `budgetUsed: null` and the fact is not shown; 140% stays 140.
- [ ] `DailySpendTile` calls `useApiQuery('/api/dashboard/daily-spend?to={local yyyy-mm-dd}')` after first paint. The tile keeps its full height while loading. On error or offline with no copy it says "Spend not available" with a retry, never ₹0. Every figure is inside `<Amount>`, and with amounts hidden the column heights are flat, so they give nothing away.
- [ ] `LatestSitePass` calls `useApiQuery('/api/sites/{id}/operation-summary?date={local yyyy-mm-dd}')`. The server's own "today" is UTC, which is yesterday until 5:30 am in India, so always send the date. Reserve the facts' height; on error show the pass without facts.
- [ ] Filters, search, "Show all", archived restore and the admin-only tools tile behave as today.

### Task 13: Site

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`, `superpowers:test-driven-development`, `dataviz`

**Files:** Modify `app/app/sites/[id]/SiteDetailPageClient.tsx`, `EditSiteModal.tsx`, `loading.tsx`, `error.tsx`, `components/tools/SiteToolsCard.tsx`, `app/app/sites/new/SitesNewPageClient.tsx` · Create `app/app/sites/[id]/{SiteProgressCard,TodayList,WeekCrew}.tsx`, `components/operations/weekCrew.ts`, `components/operations/weekCrew.test.ts`

**Interfaces — Produces:** `weekCrew(entries: Entry[], todayLocal: string): { items: { date: string; people: number }[]; capped: boolean }`.

- [ ] Tests: seven days always returned, with 0 for empty days; split rows count masons + helpers, others `peopleCount`; exactly 200 rows → `capped: true`; dates compared as `yyyy-mm-dd` text, never through `new Date()`.
- [ ] `WeekCrew` loads `/api/sites/{id}/entries?type=labour&from=&to=&limit=200` through `useApiQuery` only when an `IntersectionObserver` says it is near. Capped, failed or offline with no copy → it is not shown.
- [ ] `TodayList` shows the server figures first. Only when the phone date differs from the UTC date (midnight to 5:30 am in India) it refetches `operation-summary?date=` with the local date, so Home and Site never disagree. Test the date comparison as a pure function.
- [ ] Edit and Archive stay behind `site:update` and `site:delete`. Archive still confirms.

### Task 14: Work stages

**Skill:** `agent-skills:frontend-ui-engineering`, `dataviz`

**Files:** Modify `app/app/sites/[id]/stages/StageSummaryClient.tsx` · Create `app/app/sites/[id]/stages/{StageCard.tsx,loading.tsx}`

- [ ] `StackBar` overall split is summed from the rows already loaded. "Before stages" and "untagged" rows keep their dashed style and wording. The failed-breakdown "Tap to retry" stays. Budget missing or 0 → no percentages.

### Task 15: New log, choose a type

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`

**Files:** Modify `app/app/logs/new/LogsNewPageClient.tsx`, `components/logs/{CategoryPicker,ReportingFromCard}.tsx`, `components/constants/EntryTypeIcon.tsx`

- [ ] Replace the four PNG icons with lucide (`HardHat`, `Package`, `Truck`, `ReceiptIndianRupee`, `TriangleAlert`; unknown → `Shapes`). Remember the site for the next log as today (`reportingSite.ts`). "Reporting From", "No site selected" and "Choose site" are pinned by `reporting-site.test.ts`. Add Category uses `Sheet`; the similar-name warning flow is unchanged.

### Task 16: Entry forms

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`, `superpowers:test-driven-development`

**Files:** Modify `components/logs/{EntryForm,DynamicEntryForm,LabourCostFields}.tsx`, `app/app/logs/new/[categoryId]/page.tsx`, `app/app/logs/[entryId]/page.tsx`

- [ ] `CountInput slider` for `masonCount`, `helperCount` and `peopleCount`, passing each role's existing `countRules`. Element ids stay (`field-peopleCount`, `split-masonCount`), because errors scroll and focus by id; add a test that each id still exists.
- [ ] Entry total still excludes overtime; overtime is its own line below it. `LabourCostFields.test.ts` and `labourOvertime.test.ts` pass unedited.
- [ ] The save button sits in the page, not floating. While saving it is `loading`, so a second tap does nothing. The idempotency key code is untouched.
- [ ] Money fields keep the decimal keyboard, counts the numeric one, and `enterKeyHint="next"`, with `"done"` on the last.

### Task 17: Entry lists, work type and all operations

**Skill:** `agent-skills:frontend-ui-engineering`, `superpowers:test-driven-development`, `agent-skills:performance-optimization`

**Files:** Modify `app/app/sites/[id]/operations/**/*Client.tsx`, `components/operations/{EntryLogList,CategoryGrid,ManpowerProgress,entryFormat}.tsx`, `components/operations/typeStyles.ts`, `components/operations/typeStyles.test.ts`, `tests/ui/contrast.test.ts`

- [ ] Rewrite the string-matching parts of `contrast.test.ts` first: point them at the new tokens and keep the 13px floor. See them fail.
- [ ] Crew target becomes two `Dial`s (one for unsplit work types) in `ManpowerProgress`; no target → the plain count and "Set target". Over 100% shows the real figure. `ManpowerProgress.test.ts` stays unedited, so the sentence "Masons deployed: 13 / 60 (22%)" and "counted per day, all dates" remain in the markup, as the dial's caption.
- [ ] `typeStyles.ts` keeps `getTypeColor` and returns token classes; delete the three glow helpers and their callers in `AllOperationsPageClient.tsx`, and rewrite `typeStyles.test.ts`, which tests only those helpers.
- [ ] Each day group gets `content-visibility: auto` with an intrinsic size and 16px inner padding, so shadows are not cut. Rows themselves do not. Search highlight, running total, optimistic delete with rollback, and the "only first 200" notice stay.

### Task 18: Transfers and requests

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`

**Files:** Modify `components/transfers/TransferForm.tsx`, `app/app/requests/**/*Client.tsx`, `tests/ui/z-index.test.ts` (drop the allow-list line if the arrow badge goes)

- [ ] Slider only when Resource type is Labour (`floor` 20). Materials use a typed quantity with 0.01 steps, because units range from litres to thousands of kilos. Changing type clears nothing the user typed. Same-site and zero-quantity messages stay.

### Task 19: Approvals

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`

**Files:** Modify `app/app/admin/approvals/{page,FieldRequests,ResourceRequests,TransferApprovals}.tsx`

- [ ] One raised card per request; Approve solid, Decline raised, 12px apart. Both disabled while either is saving. Merge selects stay for duplicate reviews. Empty list: "All caught up 🎉".

### Task 20: Tools

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`, `superpowers:systematic-debugging` if a stock test fails

**Files:** Modify `components/tools/*.tsx`, `app/app/tools/page.tsx`, `app/app/sites/[id]/tools/{page,loading,error}.tsx`

- [ ] Move `ToolMovementForm`, `ToolAddModal`, `ToolLedgerDrawer` to `Sheet`. Do not touch `movementFormState.ts` or the version-conflict flow. All names in Global Constraints stay. Run the full tools browser suite, development and production.

### Task 21: Catalog

**Skill:** `agent-skills:frontend-ui-engineering`, `mobile-native`

**Files:** Modify `components/catalog/*.tsx`, `app/app/admin/catalog/page.tsx`

- [ ] Four dialogs move to `Sheet`; `MergeModal`'s `85vh` becomes the sheet's `dvh` height. `RowActionsMenu` keeps `menuPlacement.ts` and its keyboard handling. Six chips scroll sideways inside their own box.

### Task 22: Users

**Skill:** `agent-skills:frontend-ui-engineering`, `agent-skills:security-and-hardening`

**Files:** Modify `components/admin-users/*.tsx`, `app/app/admin/users/AdminUsersPageClient.tsx`

- [ ] `CreateUserDrawer` → `Sheet placement="side"`; `ResetPasswordDialog` → `Sheet`. The temporary password is shown once, is never stored or logged, and is gone from the page after closing. Your own role stays read-only. Long emails wrap.

### Task 23: Analytics, expenses, live feed, data

**Skill:** `agent-skills:frontend-ui-engineering`, `dataviz`

**Files:** Modify `app/app/admin/{analytics,expenses,live-feed,data}/*.tsx`, `components/data-export/DataExportPanel.tsx`

- [ ] Analytics: `Segmented` for the period, one total, five `ProgressBar` rows against the largest. All zeros → "No entries in this period". Live feed announces new rows politely (`aria-live="polite"`) and does not move the list while the user is scrolled down.

### Task 24: Alerts, profile, search

**Skill:** `agent-skills:frontend-ui-engineering`, `agent-skills:security-and-hardening`

**Files:** Modify `app/app/notifications/page.tsx`, `app/app/profile/*.tsx`, `components/search/*.tsx`, `components/pwa/PushOptIn.tsx`

- [ ] Profile shows details once, as the form, prefilled from the loaded profile. Today phone, region and designation start empty and blanks are not sent; prefilling keeps that rule, so test that an unchanged form sends the same values. Add **Appearance**: Same as phone, Light, Dark.
- [ ] Keep the exact admin guard around `label="Hide amounts"`; `privacy-scope.test.ts` checks it. "Delete everything" stays last, behind its typed phrase.
- [ ] Search: `Sheet placement="full"` with `navigatingRef`. Its bar has a fixed 56px height that includes the notch padding, so it is squashed on notched phones today; make the padding additional.

### Task 25: Sign-in, errors, prompts

**Skill:** `agent-skills:frontend-ui-engineering`, `agent-skills:security-and-hardening`, `mobile-native`

**Files:** Modify `app/auth/**`, `app/app/error.tsx`, `app/app/sites/[id]/{error,tools/error}.tsx`, `components/pwa/{InstallPrompt,SyncStatus}.tsx`, `components/ui/ApiUnavailableBanner.tsx`, `app/providers.tsx` (`Toaster` theme from `useTheme`)

- [ ] Keep `autocomplete` values, the labels and the generic failure message. The install prompt sits above the dock, not over it. The "not saved" sync message still stays until dismissed.

### Task 35: Offline saving that works (after Task 25; owner asked for it 2026-12-24)

**Skill:** `superpowers:test-driven-development`, `agent-skills:security-and-hardening`, `mobile-native`

**Why:** the worker's save rule has no `method: "POST"`, so it only ever matched GET. Nothing saved without signal was ever kept; the person saw an error.

**Files:** Create `lib/pwa/outbox.ts`, `lib/pwa/outbox.test.ts`, `components/pwa/SavedOnPhone.tsx`, `e2e/offline-saving.spec.ts` · Modify `app/sw.ts`, `components/pwa/SyncStatus.tsx`, `components/logs/{EntryForm,DynamicEntryForm}.tsx`, `components/transfers/TransferForm.tsx`, `app/app/profile/ProfilePageClient.tsx`, `e2e/tools.config.ts`

**Interfaces — Produces:** the worker answers a kept save with 202 and `{ success: true, data: { queued: true } }`; `isQueuedReply(data: unknown): boolean`; page to worker `OUTBOX_SEND` and `OUTBOX_COUNT`; `planReplay(entries, userId): { send; keep }`, pure.

- [ ] **Keep:** a new entry or transfer that cannot reach the server, or gets no answer within 25 seconds (the page gives up at 30), is kept with its author's user id. Kept only if it has an `Idempotency-Key`, so a save the server did receive is not repeated, and only if the worker knows who is signed in. Otherwise today's error stays. Edits and deletes are never kept.
- [ ] **Say so:** the form is replaced by "Saved on this phone. It sends by itself when you have signal.", with "Add another" and "Back to site". Never "Entry created". A small "2 waiting to send" note stays on every screen until the queue is empty.
- [ ] **Send only as its author:** before sending, ask the server who is signed in (`/api/users/me`, `no-store`); do not trust the worker's memory, which can lag a sign-in. Entries by anyone else stay on the phone, unsent and uncounted, until that person signs in again. Not signed in or no answer: send nothing.
- [ ] **When:** on the browser's sync event, and, because iPhones have none, when the app opens, returns to the front or comes back online. One run at a time.
- [ ] **Nothing lost quietly:** keep for 30 days instead of 24 hours. If the server refuses an entry, store the notice and show it until dismissed, also when the app was closed at the time. Signing out with entries waiting asks first and says they will send when the same person signs in again on this phone.
- [ ] Tests, unit: author filter, order kept, refused and retried entries, unknown author. Tests, browser: offline save shows the message and sends once when back; the same save tapped twice sends once; user B signs in while A's entry waits, B sends nothing and A's entry sends when A returns; an app update keeps the waiting entry (draft kept from Task 6); a refusal while closed shows on the next open.

---

# Phase 4: Speed

Record before and after in `docs/superpowers/perf/2026-12-redesign.md`. A change inside the noise is reverted.

### Task 26: Remove `motion`

**Skill:** `agent-skills:performance-optimization`, `agent-skills:deprecation-and-migration`

**Files:** Modify `app/providers.tsx`. The package and `components/ui/motion.tsx` stay until Task 30: unused code is not sent to phones

- [ ] Prove no use is left: `grep -rnE "motion/react|ui/motion" app components lib` prints only `components/ui/motion.tsx`. The admin tab highlight becomes a CSS transform.
- [ ] `gate:build`; every page about 38 KB lighter. Commit with the figures.

### Task 27: Load the sign-in client after first paint

**Skill:** `agent-skills:performance-optimization`, `agent-skills:security-and-hardening`, `superpowers:test-driven-development`

**Files:** Create `components/app-shell/AuthCacheBridge.tsx`, `lib/pwa/authCacheBridge.ts`, `lib/pwa/authCacheBridge.test.ts` · Modify `app/providers.tsx`, `app/app/admin/live-feed/page.tsx`, `e2e/pwa-resilience.spec.ts`

**Interfaces — Produces:** `startAuthCacheBridge(auth, { postUser, clearCaches, resetTools }): () => void`, one subscription replacing today's two.

- [ ] Tests: the first event posts the user; a different user clears the caches; the same user again does not; sign-out clears; `TOKEN_REFRESHED` resets tool data only.
- [ ] Load it with `import()` in the first effect after hydration, with **no idle delay**: until it runs, the worker does not know who is signed in. If the import fails, call `clearUserData()`, so the safe side wins.
- [ ] Run the "different user" and "admin answers are never stored" browser tests in production mode. If either fails, revert this task and keep the larger bundle.

### Task 28: Recover when a file from the old version is gone

**Skill:** `superpowers:test-driven-development`, `agent-skills:debugging-and-error-recovery`

**Files:** Create `lib/pwa/chunkError.ts`, `lib/pwa/chunkError.test.ts` · Modify `app/app/error.tsx`

**Interfaces — Produces:** `isChunkLoadError(error: unknown): boolean`; `shouldReloadOnce(storage, now): boolean`.

- [ ] Tests: `ChunkLoadError`, "Failed to fetch dynamically imported module" and "Loading CSS chunk" → true; a normal error → false; a second failure within 30 seconds → no reload; blocked storage → no reload.
- [ ] In the error screen only, where the old page is already gone, reload once if online. Never reload a page holding a half-typed entry.

### Task 29: Measure on a slow phone

**Skill:** `agent-skills:performance-optimization`, `cloudflare:web-perf` for the trace method

**Files:** Modify `scripts/bundle-budget.json`, `e2e/screens.spec.ts` · Create `docs/superpowers/perf/2026-12-redesign.md`

- [ ] With 6x CPU slowdown and Slow 4G: Home, work-type page with 200 entries, labour form. Record LCP, INP and scroll frames, before and after, three runs each, median.
- [ ] If the 200-entry list drops frames, first remove the light-side shadow from rows, then measure again.
- [ ] Repeat the long-data case at 200% text size. Set the budget file to the spec's limits. Commit.

---

# Phase 5: Harden and release

### Task 30: Remove the old look for good

**Skill:** `agent-skills:deprecation-and-migration`

**Files:** Modify `app/globals.css`, `app/layout.tsx` · Create `tests/ui/design-tokens-fence.test.ts` · Delete `components/constants/icons.tsx`, `public/icons/{labour,materials,equipment,expenses}-icon.png`

- [ ] The CSS limit is 24 KB while old and new styles live side by side. After the clean-up set it back to 17.3.
- [ ] **Ask the owner before deleting anything.** Show the list; the archive tag and branch must exist and build first.
- [ ] Fence test, written first: no Tailwind palette class, hex colour, `backdrop-blur`, `shadow-[`, `rounded-[` or `vh]` in `app/**` and `components/**` `.tsx`/`.ts` or `lib/ui/**`, except `app/styles/**` and `STATUS_BAR_COLOR`. It fails and lists what is left; fix until empty.
- [ ] After their yes: `npm uninstall motion`, delete `components/ui/motion.tsx` and `ModalShell`, the old theme aliases, `.glass-header`, `.nav-blur`, `.card-standard`, `.btn-*`, `.badge-*`, `.input-standard`. Before deleting the PNGs, grep for each name.

### Task 31: Accessibility pass

**Skill:** `agent-skills:frontend-ui-engineering`, `impeccable`

- [ ] Browser checks for: keyboard only through Home → New log → Save; focus always visible in both themes; `forced-colors`; reduced motion; 200% text; one `h1` per page and no skipped heading level. Fix what fails.

### Task 32: Security review

**Skill:** `agent-skills:security-and-hardening`, `security-review`

- [ ] Confirm, with evidence in the pull request: the frontend-only check is clean; `dangerouslySetInnerHTML` appears once, with constants only; no new outside origin (fonts are self-hosted); CSP and headers unchanged; admin answers never cached; nothing personal in `localStorage` beyond the existing keys and `siteops:theme`; role gates still on the server; `npm run audit:ci` clean.

### Task 33: Real phones, then release

**Skill:** `mobile-native`, `agent-skills:shipping-and-launch`, `superpowers:verification-before-completion`

- [ ] On one iPhone and one cheap Android, **installed**, outdoors: both themes, the notch and status bar, keyboard over the labour form, back gesture on every sheet, slider with a thumb, airplane mode with one queued entry, then the update from the old version with that entry still queued.
- [ ] App icon: when the owner supplies the graphite artwork, replace the files in `public/icons` at the same names and sizes (including maskable) and check them installed. Until then the blue S stays.
- [ ] Merge `main` in, run `gate`, `gate:build` and both browser suites. Open one pull request; merging and deploying need the owner's yes.
- [ ] After release watch web vitals and errors for 48 hours. **Undo:** roll back the deployment in Vercel. No data changed, so nothing else is needed.

---

## Order and dependencies

- Tasks 1 to 11 run in order, then 34. Tasks 12 to 25 depend only on 1 to 11, so two people can share them, with three exceptions: 12 and 13 before 20 (shared tool cards), 13 before 17 (`getTypeColor`), 24 before 25 (`useTheme` in use).
- Task 26 needs all of 8 to 25. Task 30 needs 26. Merge `main` into `feat/redesign` at the end of each phase.

## Self audit (2026-12-24)

Checked against `origin/main` at `0951e6a`: every path in the plan, all 88 files with fixed colours, 70 colour pairs, a production build, the font files, and every test that reads source code. Found and fixed:

| Found | Fix |
|---|---|
| Home "spent per day, all sites" has no data source | Owner approved one read-only endpoint (Task 34) |
| Outfit has no ₹ | Task 5 ships one glyph |
| `light-dark()` fails on Safari 16.4 to 17.4 | `data-theme` variables |
| Light honey and field outlines were under 3:1 | Two token values changed |
| Shared `lib/` folders are used by the API | Protected by allow-list |
| Sign-in could never reach 200 KB; it needs Supabase | Limit 225 KB |
| Builds rewrite the tracked `public/sw.js` | `gate:build` restores it |
| Tests here could reach the production database | Gate overrides the address |
| Old cached pages would open without styles | Task 6 retires them |
| Rolling back would leave a cache sign-out misses | Task 6 Step 1 ships first |
| New counter dropped `min`, `max`, `required` | `rules` passed through |
| Dials dropped wording a test checks | Kept as the caption |
| `typeStyles.test.ts` tests helpers being deleted | Rewritten in Task 17 |
| Skipping off-screen rows cuts their shadows | Applied to padded day groups |
| The server's "today" is UTC, so Home and Site could disagree before 5:30 am | Both use the local date (Tasks 12, 13) |
| Slider made no sense for kilos | Labour only |
| iOS status text is always white | Graphite strip in both themes |

Not proven until it is built: the speed of soft shadows on a cheap phone (Task 29), and iOS behaviour (Task 33).
