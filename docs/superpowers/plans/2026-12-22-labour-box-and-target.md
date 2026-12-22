# Labour Box and Target Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every labour work type except Brick work and Plastering a Labour box in the entry form and a "Labour deployed vs target" line on its category page.

**Architecture:** Extend the existing target feature. `labour_targets.mason_target` becomes `worker_target` (masons for split types, labour for the rest), and `isSplitLabourWorkType` decides which meaning applies. The form keeps saving `peopleCount` and `wagePerHead`; only its layout changes. Rename and merge carry targets inside the shared `rewriteEntryNames`.

**Tech Stack:** Next.js App Router, Drizzle, Postgres (Supabase), zod, vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-labour-box-and-target-design.md`

## Global Constraints
- Branch `feat/labour-box-and-target`, cut from the tip of `fix/save-hang-pwa-splash` (that branch edits the same two components). Commit the spec and this plan first.
- No AI attribution in commits or PRs.
- Read the relevant guide in `node_modules/next/dist/docs/` before editing Next.js files (AGENTS.md).
- `.env.local` may point at the live DB. Never run `db:migrate`. Run `db:apply` against prod only after the user says yes, in Task 5.
- DB tests run only against the disposable local `siteops_tools_test` database; otherwise `describeDb` skips them. A skip is not a pass.
- Targets: whole number 0-100000 or null. Both keys are required in the PUT body.
- Exact copy: `Labour`, `Count`, `Salary Amount (per person)`, `Entry total`, `Labour deployed`, `Labour target`, `counted per day, all dates`.
- Brick work and Plastering must look and behave exactly as before.

## Review Focus
1. Restoring a backup made before the rename must not silently lose mason targets (Task 1).
2. Merging two types that both have a target must not hit the unique index and fail (Task 2).
3. A blank target row on the surviving type must not beat a real one from the merged type (Task 2).
4. A helper target sent for an ordinary type is rejected, not stored unseen (Task 1).
5. Submitting an empty Labour box shows the error on the right input and focuses it (Task 4).

---

### Task 1: Rename the column and open targets to every type

**Files:**
- Create: `lib/db/migrations/0028_labour_worker_target.sql`
- Modify: `lib/db/schema.ts`, `lib/db/queries/labourTargets.ts`, `lib/validation/schemas.ts`, `app/api/sites/[id]/labour-target/route.ts`, `lib/backup/backupFile.ts`, `components/operations/ManpowerProgress.tsx` (names only)
- Test: `lib/db/queries/labourTargets.test.ts`, `app/api/sites/[id]/labour-target/route.test.ts`, `lib/backup/backupFile.test.ts`, `components/operations/ManpowerProgress.test.ts`

**Interfaces produced:**
- `type LabourTarget = { workerTarget: number | null; helperTarget: number | null }`
- `type LabourProgress = LabourTarget & { workers: number; helpers: number }`
- `getLabourProgress(siteId, workType, executor?)`: signature unchanged
- `upsertLabourTarget({ siteId, workType, workerTarget, helperTarget, userId })`
- PUT body `{ workType, workerTarget, helperTarget }`, response `{ target: LabourTarget }`

- [ ] **Step 1: Write failing tests.** Rename the mason fields in the existing tests, then add:
  - Query: render the executed SQL with `PgDialect().sqlToQuery`. For `"Plastering"` it contains `sum(mason_count)`. For `"Shuttering"` it contains `sum(people_count)` and not `sum(mason_count)`.
  - Route (replaces "rejects a work type without masons and helpers"):
    ```ts
    // { workType: "Shuttering", workerTarget: 60, helperTarget: null } -> 200, upsert called with those values
    // { workType: "Shuttering", workerTarget: 60, helperTarget: 5 }    -> 400, no upsert
    // { workType: "   ", workerTarget: 60, helperTarget: null }        -> 400, no upsert
    ```
  - Backup: `parseBackup` of a `labour_targets` row `{ masonTarget: 60, helperTarget: 40 }` returns `workerTarget: 60`. A row that already has `workerTarget: 25` is unchanged.
- [ ] **Step 2: Run** `npx vitest run lib/db/queries/labourTargets.test.ts "app/api/sites/[id]/labour-target" lib/backup/backupFile.test.ts components/operations/ManpowerProgress.test.ts`. Expected: the new cases FAIL.
- [ ] **Step 3: Migration.** `BEGIN/COMMIT`, header comment in the style of 0027. One `DO` block renames `mason_target` to `worker_target` only if `mason_target` still exists, and a second renames constraint `labour_targets_mason_target_range` to `labour_targets_worker_target_range` only if the old one exists. Safe to run twice. Put the rollback SQL in a comment.
- [ ] **Step 4: Implement.**
  - Schema: `workerTarget: integer("worker_target")` and the renamed check.
  - Query: choose the summed column with `isSplitLabourWorkType(workType)`. Ordinary types return `helpers: 0`.
  - Zod: drop the split-only refine on `workType`; add an object refine on path `helperTarget`: `Helper targets are only supported for Plastering and Brickwork`.
  - `parseBackup`: copy `masonTarget` to `workerTarget` on `labour_targets` rows that lack `workerTarget`.
  - `ManpowerProgress`: use the new field names; the visible text does not change.
- [ ] **Step 5: Run** the Step 2 command and `npm run lint`. Expected: PASS. `grep -rnE "masonTarget|mason_target" app lib components` finds only the 0027 and 0028 migrations and the backup mapping with its test.
- [ ] **Step 6: Commit** `feat(labour): targets for every work type (worker_target)`

### Task 2: Carry targets through rename and merge

**Files:**
- Modify: `lib/catalog/rewriteEntryNames.ts`
- Test: `lib/catalog/rewriteEntryNames.test.ts`, `app/api/admin/catalog/merge/route.test.ts`

**Interfaces:** `rewriteEntryNames(tx, categoryName, from, to): Promise<number>` is unchanged and still counts entry rows only. Rename and merge both call it inside their transaction, so neither route changes.

- [ ] **Step 1: Write failing DB tests** with `withRollback` and unique names, category `"Labour"`:
  - Rename: a target of 60 under `from` is found under `to`; none is left under `from`; another work type's target is untouched.
  - Merge, both set: `from` 60 and `to` 25 leaves one row, `to` = 25.
  - Merge, blank survivor: `from` 60 and `to` null/null leaves one row, `to` = 60.
  - Category `"Work Stage"` with the same text leaves targets untouched.
  - `from === to` leaves the target in place.
- [ ] **Step 2: Add a mocked merge-route test** (runs without a DB): merging in category `Labour` issues a statement containing `labour_targets`; merging in `Materials` does not.
- [ ] **Step 3: Run** both files, with `DATABASE_URL` set to the local `siteops_tools_test` database with 0027 and 0028 applied. Expected: FAIL, not skipped.
- [ ] **Step 4: Implement.** Only when `categoryName === "Labour"` and `from !== to`, run in this order on `tx`:
  1. Delete `to` rows with both targets null where the same site has a `from` row.
  2. Delete `from` rows where the same site still has a `to` row.
  3. Update the remaining `from` rows to `to`.
- [ ] **Step 5: Run** both files again. Expected: PASS.
- [ ] **Step 6: Commit** `fix(catalog): renaming or merging a work type keeps its target`

### Task 3: Labour deployed line on the category page

**Files:**
- Modify: `components/operations/ManpowerProgress.tsx`, `app/app/sites/[id]/operations/[type]/[category]/page.tsx`, `CategoryDetailPageClient.tsx` (comment only)
- Test: `components/operations/ManpowerProgress.test.ts`

**Interfaces:** consumes `LabourProgress` from Task 1. Props stay `{ siteId, workType, initial }`; the component calls `isSplitLabourWorkType(workType)` itself.

- [ ] **Step 1: Write failing tests** for `workType: "Shuttering"`:
  - Workers 13, target 60: contains `Labour deployed: 13 / 60 (22%)` and `Edit target`; contains neither `Masons` nor `Helpers`.
  - No target: contains `Labour deployed: 13<` and `Set target`.
  - The existing Plastering tests still pass with their text unchanged.
- [ ] **Step 2: Run** `npx vitest run components/operations/ManpowerProgress.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Ordinary types show one line and one full-width `Labour target` input, and always send `helperTarget: null`. In `page.tsx`, load progress for every `type === "labour"` category. Update comments that say "split only".
- [ ] **Step 4: Run** the test and `npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(labour): show labour deployed vs target on every work type`

### Task 4: Labour box in the entry form

**Files:**
- Create: `components/logs/LabourCostFields.tsx`, `components/logs/LabourCostFields.test.ts`
- Modify: `components/logs/EntryForm.tsx`, `components/logs/entryFieldRegistry.ts`

**Interfaces produced:** `LabourCostFields({ splitLabour, values, update, fieldError })`, where `fieldError` is `ValidationFailure | null`. Move `SplitLabourFields` out of `EntryForm.tsx` into this file so one role box serves Mason, Helper and Labour.

- [ ] **Step 1: Write failing tests** with `renderToStaticMarkup`:
  - Ordinary, count 5, wage 900: contains `Labour`, `Count`, `Salary Amount (per person)`, `₹900`, `Entry total` and `₹4,500`; contains neither `Mason` nor `Helper`.
  - Ordinary inputs have ids `field-peopleCount` and `field-wagePerHead`, are `required`, and use min/max/step from `ENTRY_FIELD_CONSTRAINTS`.
  - A `wagePerHead` error renders once, with `role="alert"`, after the `field-wagePerHead` input.
  - Split: contains `Mason` and `Helper`, the ids `split-masonCount` and `split-helperCount`, and the `field-masonCount` anchor.
- [ ] **Step 2: Run** `npx vitest run components/logs`. Expected: the new file FAILS.
- [ ] **Step 3: Implement.**
  - Totals come from `labourSpend`, without overtime.
  - The Labour box is full width and its labels carry the ` *` required mark.
  - `EntryForm` renders `LabourCostFields` at `peopleCount` for all labour entries, and only `LabourOvertimeFields` at `wagePerHead`.
  - Registry labels, so error messages match the box: `peopleCount` becomes `Labour Count`, `wagePerHead` becomes `Salary Amount (per person)`.
  - Payload building and validation rules do not change.
- [ ] **Step 4: Run** `npx vitest run components/logs` and `npm run lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(labour): labour box with live total in the entry form`

### Task 5: Verify and release

- [ ] **Step 1: Full suite** against the local test database: `npx vitest run --no-file-parallelism --testTimeout=30000`, then `npm run lint` and `npm run build`. Expected: all pass. List any skipped suites.
- [ ] **Step 2: Run the app on the local database**, at 360px and desktop width:
  - Add and edit a Shuttering entry with OT on and off. The saved total equals count × salary + OT.
  - Submit an empty box: the error shows and the input gets focus.
  - Switch Shuttering to Brick work and back: the right boxes show and the entry saves.
  - Set, edit, clear and exceed a Shuttering target. Check a custom type and one with a long name.
  - Rename Shuttering in the admin catalog: its target follows.
  - Brick work and Plastering look the same as before.
- [ ] **Step 3: Release, only after the user says yes.**
  1. Take a `pg_dump` (command in `scripts/db-apply.mts`) and note the current `mason_target` values.
  2. Build the production deployment without making it live.
  3. Run `npm run db:apply -- lib/db/migrations/0028_labour_worker_target.sql`, then make the deployment live straight away.
  4. Check that Brick work targets match the noted values and that a Shuttering page loads.
  5. To roll back: put the old deployment back and run the rollback SQL from the 0028 comment.
