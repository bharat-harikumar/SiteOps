import { eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import { usageSourcesForCategory } from "@/lib/catalog/usageSources";
import { labourTargets, siteStages, subcategories } from "@/lib/db/schema";
import { isSplitLabourWorkType } from "@/lib/validation/schemas";

// Accepts the shared db or a transaction handle.
type Executor = Pick<PgDatabase<PgQueryResultHKT, Record<string, unknown>>, "select" | "execute">;

// Entries store a catalog item's NAME as free text (no FK), so renaming or
// merging an item must rewrite the entries that carry the old name or they fall
// out of every report that groups by the catalog name. Shared by rename and
// merge so there is one implementation of "what does this name touch".
//
// Rewrites every usage source of the category (Work Stage spans four entry
// tables) across ALL sites, including archived and soft-deleted ones: the name
// is global, and a partial rewrite would leave the same stage under two names.
// Returns how many entry rows changed.
export async function rewriteEntryNames(
  tx: Executor,
  categoryName: string,
  from: string,
  to: string,
): Promise<number> {
  let rewritten = 0;
  for (const usageSource of usageSourcesForCategory(categoryName)) {
    // SET takes an unqualified column name; interpolating the PgColumn renders it
    // table-qualified, which Postgres rejects (42703).
    const setColumn = sql.identifier(usageSource.column.name);
    const rows = (await tx.execute(
      sql`with u as (update ${usageSource.table} set ${setColumn} = ${to} where ${usageSource.column} = ${from} returning 1) select count(*)::int as n from u`,
    )) as Array<{ n: number }>;
    rewritten += Number(rows[0]?.n ?? 0);
  }
  if (categoryName === "Labour" && from !== to) await moveLabourTargets(tx, from, to);
  if (categoryName === "Work Stage" && from !== to) await moveSiteStages(tx, from, to);
  return rewritten;
}

// Targets are keyed by (site, work type NAME), so they must follow the name too.
// Where a site has a target under both names, the one already under `to` is kept;
// a blank row (both targets cleared) does not count as having one. Only split
// types have helpers, so a helper target is dropped when `to` is an ordinary type.
async function moveLabourTargets(tx: Executor, from: string, to: string) {
  await tx.execute(sql`
    delete from ${labourTargets} t
     where t.work_type = ${to} and t.worker_target is null and t.helper_target is null
       and exists (select 1 from ${labourTargets} o where o.site_id = t.site_id and o.work_type = ${from})`);
  await tx.execute(sql`
    delete from ${labourTargets} t
     where t.work_type = ${from}
       and exists (select 1 from ${labourTargets} o where o.site_id = t.site_id and o.work_type = ${to})`);
  const dropHelpers = isSplitLabourWorkType(to) ? sql`` : sql`, helper_target = null`;
  await tx.execute(sql`update ${labourTargets} set work_type = ${to}${dropHelpers} where work_type = ${from}`);
}

// Site stage lists are keyed by (site, stage NAME) too. Where a list has both, they
// become one, finished only if both were: open work must not be hidden by a merge.
async function moveSiteStages(tx: Executor, from: string, to: string) {
  await tx.execute(sql`
    update ${siteStages} t
       set finished_on = case when t.finished_on is not null and o.finished_on is not null
                              then greatest(t.finished_on, o.finished_on) end
      from ${siteStages} o
     where t.stage = ${to} and o.stage = ${from} and o.site_id = t.site_id`);
  await tx.execute(sql`
    delete from ${siteStages} t
     where t.stage = ${from}
       and exists (select 1 from ${siteStages} o where o.site_id = t.site_id and o.stage = ${to})`);
  await tx.execute(sql`update ${siteStages} set stage = ${to} where stage = ${from}`);
}

// Called when a work type is deleted, so its target cannot outlive it and attach
// itself to a later item with the same name.
export async function deleteLabourTargets(tx: Executor, workType: string) {
  await tx.execute(sql`delete from ${labourTargets} where work_type = ${workType}`);
}

// Row-locks every item of the category (FOR UPDATE) and returns them. Rename,
// merge and (de)activation call this first so two admins cannot rewrite the same
// category at once, and so an entry being saved against one of these items
// (which takes a FOR SHARE lock on its row — see lockCatalogMembers) either
// finishes before the rewrite or sees the new name after it.
export async function lockCategoryItems(tx: Executor, categoryId: string) {
  return tx
    .select({
      subcategoryId: subcategories.subcategoryId,
      name: subcategories.name,
      isActive: subcategories.isActive,
    })
    .from(subcategories)
    .where(eq(subcategories.categoryId, categoryId))
    .for("update");
}
