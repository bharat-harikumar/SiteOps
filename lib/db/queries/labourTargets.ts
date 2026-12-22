import { sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { labourTargets } from "@/lib/db/schema";
import { isSplitLabourWorkType } from "@/lib/validation/schemas";

// `worker` means masons on split work types (Plastering / Brick work) and labour
// on every other type, which has no helpers.
export type LabourTarget = { workerTarget: number | null; helperTarget: number | null };
export type LabourProgress = LabourTarget & { workers: number; helpers: number };

type Executor = { execute: (query: ReturnType<typeof sql>) => Promise<unknown> };

type RawRow = {
  workers: number | string | null;
  helpers: number | string | null;
  worker_target: number | string | null;
  helper_target: number | string | null;
};

const toTarget = (v: number | string | null) => (v == null ? null : Number(v));

// Person-days deployed across ALL entries for this site + exact work_type
// (the category page's own filter is eq(work_type)), independent of the page's
// date/stage filters and row cap, plus the planned target. The aggregate always
// yields one row; the target subselects hit labour_targets' unique index.
export async function getLabourProgress(
  siteId: string,
  workType: string,
  executor: Executor = db,
): Promise<LabourProgress> {
  const counts = isSplitLabourWorkType(workType)
    ? sql`coalesce(sum(mason_count), 0)::int as workers, coalesce(sum(helper_count), 0)::int as helpers`
    : // Entries logged while this type was still a split one (it was renamed since)
      // hold their people in mason/helper_count with people_count 0.
      sql`coalesce(sum(coalesce(people_count, 0) + coalesce(mason_count, 0) + coalesce(helper_count, 0)), 0)::int as workers,
           0 as helpers`;
  const result = await executor.execute(sql`
    select ${counts},
           (select worker_target from labour_targets
             where site_id = ${siteId}::uuid and work_type = ${workType}) as worker_target,
           (select helper_target from labour_targets
             where site_id = ${siteId}::uuid and work_type = ${workType}) as helper_target
      from labour_entries
     where site_id = ${siteId}::uuid and work_type = ${workType}
  `);
  // postgres-js returns the rows array directly; other drivers wrap in { rows }.
  const rows = (Array.isArray(result) ? result : (result as { rows?: RawRow[] })?.rows ?? []) as RawRow[];
  const row = rows[0];
  return {
    workers: Number(row?.workers ?? 0),
    helpers: Number(row?.helpers ?? 0),
    workerTarget: toTarget(row?.worker_target ?? null),
    helperTarget: toTarget(row?.helper_target ?? null),
  };
}

// Atomic insert-or-replace keyed on (site_id, work_type): concurrent saves
// cannot create duplicates; the last write wins.
export async function upsertLabourTarget(input: {
  siteId: string;
  workType: string;
  workerTarget: number | null;
  helperTarget: number | null;
  userId: string;
}): Promise<LabourTarget> {
  const values = {
    workerTarget: input.workerTarget,
    helperTarget: input.helperTarget,
    updatedBy: input.userId,
    updatedAt: new Date(),
  };
  const [row] = await db
    .insert(labourTargets)
    .values({ siteId: input.siteId, workType: input.workType, ...values })
    .onConflictDoUpdate({ target: [labourTargets.siteId, labourTargets.workType], set: values })
    .returning({ workerTarget: labourTargets.workerTarget, helperTarget: labourTargets.helperTarget });
  return row;
}
