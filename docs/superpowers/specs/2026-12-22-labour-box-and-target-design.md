# Labour box and target for all work types: design

Date: 2026-12-22 · Owner: Bharat Harikumar · Size: small change · Status: approved
Builds on: `2026-11-20-labour-manpower-target-design.md`

## Why
Track progress. Brick work and Plastering already show masons and helpers deployed against a target.
Other work types (first asked for: Shuttering, Steel work, Electric work, Paint work, Plumbing) need the
same, with a single "Labour" group, because Mason/Helper is specific to Brick work and Plastering.

## What gets built
Applies to **every labour work type except Brick work and Plastering**, including Concrete, Tile, Wood
and custom types. The rule is "not `isSplitLabourWorkType`", so there is no new list to maintain.

**1. Entry form (add and edit): Labour box**

```
+- Labour ---------------------+
| Count                [ 5   ] |
| Salary Amount (per person)   |
|                      [ 900 ] |
| 5 x ₹900 = ₹4,500            |
+------------------------------+
| Entry total           ₹4,500 |
( ) Enable OT
```

- Same styling as the Mason box, full width.
- Uses the existing `peopleCount` and `wagePerHead` fields. Their limits and required rules do not change.
- Overtime works as it does today. As in the Brick work form, "Entry total" excludes overtime.

**2. Labour category page: progress line**

`Labour deployed: 13 / 60 (22%)`, the note `counted per day, all dates`, and Set target / Edit target
with one input, `Labour target`.

- Deployed = the sum of people (plus any masons/helpers logged before a split type was renamed) over all entries for that site and exact work type. It ignores the page
  filters. Past entries count immediately.
- Same rules as today: whole number 0-100000 or blank; Admin or the site's Supervisor can edit; over 100% allowed.

**3. Database**

- Rename `labour_targets.mason_target` to `worker_target`, and its range CHECK to match. Existing values are kept.
- `worker_target` means masons for Brick work and Plastering, and labour for every other type.
- `helper_target` is used only by Brick work and Plastering. The API rejects a helper target for other types.
- The API field `masonTarget` becomes `workerTarget`. The target API accepts any work type name (1-100 characters).

Brick work and Plastering look and behave exactly as before.

## Approaches
- **Rename `mason_target` to `worker_target`** (picked by the user): one general column, no extra column.
  Cost: the live code reads the old name, so there is a short break during deploy.
- Add a `labour_target` column: no break during deploy, but one more column.
- One row per role: takes future roles, but rewrites a working table for roles nobody asked for.

## Deploy and rollback
- The SQL must run at the moment the new code goes live. In between, target saves and backup/export fail, and so do:
  - SQL first, old code still live: the Brick work and Plastering category pages.
  - New code first, SQL not run: every labour category page, and renaming, merging or deleting a work type.
- Entry logging is not affected.
- Order: build the new version, run the SQL with `npm run db:apply` (never `db:migrate`), then make it live straight away.
- Rolling back the code also means renaming the column back.
- Backups made before the rename store `masonTarget`. Restore maps it to `workerTarget`, so old targets are not lost.
- A tab left open across the deploy gets an error when saving a target, until it is refreshed.

## Renaming and merging work types (added at approval)
Targets are stored by work type name, so today a rename or merge leaves the target behind.
- **Rename:** the target moves to the new name on every site, in the same transaction as the entries.
- **Merge:** if only the old type has a target on a site, it moves. If both have one, the surviving type's
  target is kept and the old one is deleted (builder's call: adding them up would invent a number nobody planned).

- **Between split and ordinary types:** a helper target is dropped when the new name has no helpers.
- **Delete:** deleting an unused work type deletes its targets too.
- **Known limit:** merging an ordinary type into Brick work or Plastering does not add its people to the Masons count.

## Not included
New roles, tracking individual workers, new entry columns, targets on other screens, and changes to how
entries are listed ("5 people x ₹900").

## Checks
- Rename and merge: target moves; both-have-targets merge keeps the survivor's; a failure rolls back entries and targets together.
- Form: add and edit, one split type and one ordinary type, switching between them, overtime on and off, 360px wide.
- Target: save, clear, 0, over 100%; helper target on an ordinary type is rejected; another site's Supervisor is refused.
- Brick work and Plastering show the same numbers before and after the rename.
