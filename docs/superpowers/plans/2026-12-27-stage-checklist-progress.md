# Stage Checklist Progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A site's progress is worked out from which of its work stages are finished, never typed.

**Architecture:** One new table (`site_stages`) says which stages belong to a site and when each was finished; everything else (started, last entry, "Now") is read from entries. One pure module turns those facts into the figures, and every screen uses it. Two endpoints write: the whole list, and one stage finished or open.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle + postgres.js, Zod, SWR, Serwist, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-27-stage-checklist-progress-design.md`

## Global Constraints
- Progress = finished ÷ listed stages, whole number. Completed = 100%. No list = status, never 0%. Under 100% until every stage is finished.
- "Finished?" is asked after 14 days without an entry while the site has newer ones; nothing finishes by itself.
- An admin or the site's own supervisor may write (`assertSiteWritable`). Archived sites are 404.
- Stage name max 100. "Other" is never offered. Entries and costs are never touched by a list change.
- The migration is applied before the deploy, only with the owner's yes. Tests never run against `.env*` databases.
- No new dependency. New table: RLS, `post-push.sql`, `tableRegistry.ts`.
- Exact copy comes from the spec's drawings.

## Review Focus
- Two taps made without signal on one stage (finished, then open again): both apply, in order.
- A backup taken before this release restores (its sites have no "no stages" value).
- A stage deactivated in the catalog and already on the list: saving the list again keeps it.
- A renamed or merged stage while a "finished" waits on a phone: the person is told, nothing is changed silently.
- The chosen stage is changed after the switch was turned on: the switch must not finish the new stage.

## Files
| File | Job |
|---|---|
| `lib/db/migrations/0030_site_stages.sql`, `lib/db/schema.ts`, `lib/db/scripts/post-push.sql`, `lib/export/tableRegistry.ts`, `lib/backup/restoreSnapshot.ts` | Storage, backup, restore |
| `lib/stages/progress.ts` | Pure figures and suggestions; safe in the browser |
| `lib/db/queries/siteStages.ts` | Every read and write of `site_stages` |
| `app/api/sites/[id]/stage-list/route.ts`, `.../stage-finished/route.ts` | Endpoints |
| `lib/catalog/rewriteEntryNames.ts`, `app/api/forms/subcategories/[id]/route.ts` | Rename, merge, delete guard |
| `lib/pwa/outbox.ts`, `lib/pwa/replayOutcome.ts`, `app/sw.ts` | Keeping "finished" without signal |
| `lib/client/stages.ts` | The page's calls to both endpoints and the "Mark the site completed" offer |
| `components/stages/ChooseStagesSheet.tsx`, `SetUpStagesCard.tsx` | Choosing the list |
| `components/logs/useStageFinished.ts` | The entry form's switch |
| Site page, Work stages page, Home, New/Edit site | Showing the figure |

### Task 1: Table, backup and restore
**Files:** the storage row above. Test: `lib/backup/restoreSnapshot.test.ts`, `lib/export/tableRegistry.test.ts` (existing guard).
**Produces:** `siteStages` (`siteId, stage, finishedOn: string|null, updatedBy, updatedAt`), `sites.noStages: boolean`.
- [ ] Failing test: a parsed backup without `site_stages` and whose sites lack `noStages` restores, and the site has `noStages === false`.
- [ ] Write schema + migration 0030 (idempotent, transaction, RLS `ss:select` / `ss:write`), register, `undefined → DEFAULT` in `insertChunk`.
- [ ] Apply the migration file twice to the scratch database; run both tests. Commit.

### Task 2: The figures
**Files:** Create `lib/stages/progress.ts`; test beside it.
**Produces:**
- `type ListedStage = { stage: string; finishedOn: string|null; lastDate: string|null }`
- `type StageCount = { finished: number; total: number }`, `countStages(list): StageCount`
- `progressOf(status, count): number|null`, `currentStage(list): string|null`
- `isQuiet(lastDate, siteLastDate, today): boolean`, `quietFor(lastDate, today): string` ("2 weeks")
- `suggestStages(choices: {stage, lastDate}[], siteLastDate, today): {stage, on: boolean, finishedOn: string|null}[]`
- `isCatchAll(stage): boolean` ("Other")
- [ ] Failing tests: none→null; 0/4→0; 13/15→87; 4/4→100; 299/300→99; Completed→100 with or without a list; "Now" ignores finished and unstarted; 13 days no, 14 yes, site with nothing newer no; suggestions as in the spec.
- [ ] Implement, run, commit.

### Task 3: Reads and writes
**Files:** Create `lib/db/queries/siteStages.ts`; DB test beside it. Modify `rewriteEntryNames.ts`, its test.
**Produces:**
- `getStageList(siteId, exec?): Promise<{stage, finishedOn}[]>` in catalog order
- `saveStageList(tx, {siteId, userId, stages: {stage, finishedOn}[], noStages}): Promise<void>` – kept rows keep their date; only new names must be active; "Other" refused
- `setStageFinished(tx, {siteId, userId, stage, finishedOn, keptAt: Date|null}): Promise<"saved"|"ignored"|"not_listed">` – a kept one stores `updatedAt = keptAt`
- `countStagesBySite(exec, siteIds): Promise<Map<string, StageCount>>`, `countStageLists(exec, stage): Promise<number>` (deleted sites left out)
- `moveSiteStages` inside `rewriteEntryNames` for "Work Stage"
- [ ] Failing DB tests for each line above plus the two-taps case and both merge cases. Implement, run, commit.

### Task 4: Endpoints and catalog guard
- `PUT /stage-list` body `{ stages: {stage, finishedOn: date|null}[] (≤200, unique), noStages?: boolean }` (`noStages` only with no stages) → `{ progress }`; clears the site cache.
- `POST /stage-finished` body `{ stage, finishedOn: date|null }`, header `X-Kept-At` (ms) → `{ saved: boolean, allFinished: boolean, offerCompleted: boolean }`; `not_listed` → 409 `"Plastering" is not on this site's stage list`.
- Dates: real calendar days, at most one day past UTC today.
- Catalog delete: 409 when any site's list has the stage.
- [ ] Failing route tests (403/404/401 pass-through, bad bodies, saved/ignored/not listed, offer only for an admin on a site not completed). Implement, run, commit.

### Task 5: Without signal
- `isKeepable` also `POST /api/sites/{id}/stage-finished`; `KEPT_AT_HEADER = "X-Kept-At"` sent by the worker with every kept save; `describeRejectedWrite` names the stage; counts say "changes", not "entries".
- [ ] Failing tests in `outbox.test.ts`, `replayOutcome.test.ts`. Implement, run, commit.

### Task 6: Choosing the stages
- `loadSiteStages(siteId)` in `app/app/sites/[id]/stages/loadStages.ts` → `{ rows, listed: ListedStage[], choices: {stage,lastDate}[], lastDate }`.
- `ChooseStagesSheet({ open, onClose, siteId, stages, onSaved })`, first time with the "Finished?" column and the question; later asks before forgetting a finished stage. "Add a stage" shares `useCatalogCreate` with `SubcategoryCombobox`.
- `SetUpStagesCard` for admins on an unsettled site; "Later" lasts until the site is next opened.
- [ ] Browser tests written first in `e2e/stages.spec.ts` (listed in `e2e/tools.config.ts`). Implement.

### Task 7: Work stages page and site page
- Listed stages first with state and one button (Mark finished / Open again / Yes); then "Also logged, not on the list" with Add; then the rest as today.
- The ring shows the figure, "Now: X" and "9 of 15 stages finished", and opens the page; without a list it shows the status.
- [ ] Pure `stageState` text tested in `stageView.test.ts`. Implement, commit.

### Task 8: Finishing a stage while logging
- `EntryForm` takes `siteStages: {stage, finishedOn}[]`; the site's own stages come first; the switch as in the spec; `finishedChange(choice, listed, date, today)` pure and tested.
- [ ] Browser tests: finish while logging; offline kept; failure message. Implement, commit.

### Task 9: Home, New site, Edit site
- `DashboardSite.progress: number|null` from `countStagesBySite`; Progress and Phase boxes removed; existing browser tests that typed them changed to stages.
- [ ] Implement, commit.

### Task 10: Whole check
- [ ] `frontendOnly.mjs` exceptions with their test; gate; database suite; build and size limits; own review of the branch; PR against `main`; then the full browser suite and page scans, results added to the PR.
