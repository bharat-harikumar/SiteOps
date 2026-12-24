# SiteOps Client Walkthrough Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One self-contained HTML page: a guided tour of SiteOps (recreated screens, mock data) with per-chapter questions whose answers the client sends back.

**Architecture:** A single `index.html` with inline CSS and JS, no build step and no external requests except Google Fonts (if the app uses one). Three layers in the one file: (1) a token-faithful CSS copy of the SiteOps look, (2) screen templates (functions returning HTML strings of mock-data screens), (3) a tour engine driven by a `CHAPTERS` data array: device frame, spotlight + hint, tap-to-advance, Play/autoplay, chapter rail, question cards, answers store, and the finish screen.

**Tech Stack:** Plain HTML/CSS/JS. Lucide icons inlined as SVG (the app uses `lucide-react`). Published with `mcp__claude-artifacts__publish_files`.

**Spec:** `docs/superpowers/specs/2026-12-09-client-walkthrough-design.md`

## Global Constraints

- Mock data only: "Site A/B/C", "Worker 1…", "Supervisor 1", "Material X/Y", round numbers. No string copied from `.env.local`, the live DB or real names.
- Supervisor chapters render in a phone frame (390×844 logical); admin chapters in a laptop/browser frame (~1180×740), scaled to fit.
- Captions/hints: one line, plain words, at most ~12 words.
- Questions: 1–3 per chapter; single-choice buttons or multi-select chips, plus an optional "Tell us more" note.
- Answers persist in `localStorage` key `siteops-tour-answers-v1`.
- WhatsApp target: `https://wa.me/919633729284?text=<encoded summary>`. Email: `mailto:?subject=SiteOps%20feedback&body=<encoded summary>`, with no fixed address. Copy (Clipboard API with a textarea fallback) and Download (`siteops-feedback.txt` via a Blob).
- Road chapter is labelled "Proposed: tell us if this fits".
- Keyboard: Tab/Enter work on hotspots and buttons; Left/Right arrows go to the previous/next step; `prefers-reduced-motion` disables the finger animation and transitions.
- Width < 900px: the chapter rail collapses into a top select-style menu and the device frame scales to the viewport.

## Review Focus

- Client reloads mid-tour → answers and current chapter are restored (test in Task 4).
- Long note text containing `&`, `#`, newlines or emoji → the WhatsApp/mail URL stays valid and the text survives intact (Task 4).
- Client taps somewhere other than the hotspot → nothing breaks; the hint pulses again (Task 3).
- Opened on a phone → the device frame and question card fit with no horizontal scroll (Task 5).
- Play pressed, then the user taps manually → autoplay stops cleanly with no double advance (Task 3).

---

### Task 1: Study the real screens and extract the look

**Files:**
- Read: `app/globals.css` (or wherever the Tailwind theme/tokens live), `design-system/siteops/*`, `components/app-shell/*`, `components/ui/page-primitives*`, plus the page and client component for every chapter screen in the spec.
- Create: `docs/client-walkthrough/screen-notes.md` (scratch notes, deleted at the end)

**Produces:** a token list (colours, radius, shadows, font family/sizes) and, per screen, the visible sections in order with their labels, copied from the code.

- [ ] Step 1: Locate the tokens and the font; write them into the notes.
- [ ] Step 2: For each of the 15 chapter screens, list the header, sections, cards, buttons and form fields with their exact labels.
- [ ] Step 3: Check: every chapter in the spec has an entry with ≥3 concrete elements.

### Task 2: Screen templates with mock data

**Files:** Create `docs/client-walkthrough/index.html` (CSS + `SCREENS` object).

**Produces:** `SCREENS: Record<string, () => string>`. Each screen's HTML carries `data-hot="<id>"` attributes on the elements the tour points at. Screen ids: `home, site, site-ops, log-pick, log-form, log-saved, req-list, req-new, transfer, tools, notif, profile, adm-approvals, adm-users, adm-catalog, adm-expenses, adm-analytics, adm-live, adm-data, adm-newsite, road-list, road-new, road-view, road-edit, road-deleted`.

- [ ] Step 1: Write the tokens as CSS variables, plus the phone shell (header + footer nav: Home, Requests, New Log, Transfers, Admin, Profile) and the admin shell (tab nav: Approvals, Users, Catalog, Expenses, Analytics, Live Feed, Data).
- [ ] Step 2: Implement every screen id above, following the Task 1 notes.
- [ ] Step 3: Verify in the browser pane: a debug query `?screen=<id>` renders each screen alone; screenshot each one and compare it side by side against its notes.

### Task 3: Tour engine

**Files:** Modify `docs/client-walkthrough/index.html`.

**Interfaces:**
- `CHAPTERS: {id, part: 1|2|3, title, frame: 'phone'|'laptop', steps: {screen, hot, hint}[], questions: Question[]}[]`
- `Question: {id, text, kind: 'one'|'many', options: string[], note: boolean}`
- `goto(chapterIdx, stepIdx)`, `next()`, `prev()`, `play()`, `stop()`

- [ ] Step 1: Write the `CHAPTERS` data: welcome, 6 supervisor, 8 admin, 1 road (list → add → view → edit → delete), and finish. 3–6 steps each, with the questions from the spec refined per screen.
- [ ] Step 2: Render: chapter rail (with done ticks), device frame, a spotlight ring on `[data-hot]` with a hint bubble, Back/Play/Next and a "Step x of y" counter.
- [ ] Step 3: Tapping the hotspot calls `next()`; a tap elsewhere re-pulses the hint. After the last step of a chapter, show its question card; "Continue" moves to the next chapter.
- [ ] Step 4: `play()` moves an animated finger to the hotspot, taps, and advances every ~2.2s until the question card; any manual input calls `stop()`.
- [ ] Step 5: Verify in the browser pane: click through all chapters with hotspots only; press Play, then click mid-way to check the single advance; press the arrow keys.

### Task 4: Answers and the send-back screen

**Files:** Modify `docs/client-walkthrough/index.html`.

**Interfaces:** `saveAnswer(qid, value, note)`, `loadState()`, `buildSummary(): string` (plain text, grouped by chapter, skipping unanswered questions).

- [ ] Step 1: Persist answers and position on every change; restore them on load.
- [ ] Step 2: The finish screen shows the summary plus WhatsApp, Email, Copy and Download buttons, built per Global Constraints.
- [ ] Step 3: Verify via `javascript_tool`: set a note to `A & B #1\nline2 🚧`, then check `decodeURIComponent` of the wa.me `text` param equals the summary; reload and check the answers are restored.

### Task 5: Responsive pass, accessibility pass, publish

- [ ] Step 1: Resize the pane to mobile (375×812): no horizontal scroll, the rail becomes a top menu, the frame scales. Then reset to desktop.
- [ ] Step 2: Read through every data string in `SCREENS`: all must follow the placeholder pattern (Site A, Worker 1, Material X, round numbers). Never open the live DB. Grep for the `.env.local` hostnames → none.
- [ ] Step 3: Read `guide` topic `pages`, then publish `docs/client-walkthrough/index.html` with `publish_files` (title "SiteOps: guided walkthrough", icon `map`).
- [ ] Step 4: Open the published URL and check the first chapter and the finish screen.
- [ ] Step 5: Delete `screen-notes.md`. Leave the HTML in the repo uncommitted and ask the user whether to commit it.
