import { and, eq, inArray, lte, notInArray, sql } from "drizzle-orm";

import { CatalogChangedError } from "@/lib/catalog/lockCatalogMembers";
import { db } from "@/lib/db/client";
import type { Tx } from "@/lib/db/guard";
import { categories, siteStages, sites, subcategories } from "@/lib/db/schema";
import type { ListedStage, StageCount } from "@/lib/stages/progress";

// The shared db or a transaction handle.
type Executor = Pick<Tx, "select">;
export type StageEntry = Pick<ListedStage, "stage" | "finishedOn">;

const LIST_KEY = "Work Stage";

/** A site's stages in the catalog's order, which is the order of building. */
export async function getStageList(siteId: string, exec: Executor = db): Promise<StageEntry[]> {
  const place = sql`(select min(s.sort_order) from ${subcategories} s join ${categories} c on c.category_id = s.category_id
    where c.name = ${LIST_KEY} and s.name = ${siteStages.stage})`;
  return exec
    .select({ stage: siteStages.stage, finishedOn: siteStages.finishedOn })
    .from(siteStages)
    .where(eq(siteStages.siteId, siteId))
    .orderBy(sql`${place} nulls last`, siteStages.stage);
}

/**
 * Makes `stages` the site's whole list. A stage already on it keeps its finish
 * date, which someone may have changed since this list was drawn up; the date
 * given counts for new ones. Entries are never touched.
 */
export async function saveStageList(
  tx: Tx,
  { siteId, userId, stages, noStages }: { siteId: string; userId: string; stages: StageEntry[]; noStages: boolean },
): Promise<void> {
  // Also makes two people saving the same site's list take turns.
  await tx.update(sites).set({ noStages }).where(eq(sites.siteId, siteId));

  // Held until the end, so a rename cannot land between this check and the write.
  const catalog = await tx
    .select({ name: subcategories.name, isActive: subcategories.isActive })
    .from(subcategories)
    .innerJoin(categories, eq(categories.categoryId, subcategories.categoryId))
    .where(eq(categories.name, LIST_KEY))
    .for("share", { of: subcategories });
  const active = new Set(catalog.filter((item) => item.isActive).map((item) => item.name));
  const listed = new Set((await getStageList(siteId, tx)).map((row) => row.stage));

  const added = stages.filter(({ stage }) => !listed.has(stage));
  const gone = added.find(({ stage }) => !active.has(stage));
  if (gone) throw new CatalogChangedError(LIST_KEY, gone.stage);

  const names = stages.map(({ stage }) => stage);
  await tx
    .delete(siteStages)
    .where(and(eq(siteStages.siteId, siteId), names.length > 0 ? notInArray(siteStages.stage, names) : undefined));
  if (added.length > 0) {
    await tx
      .insert(siteStages)
      .values(added.map(({ stage, finishedOn }) => ({ siteId, stage, finishedOn, updatedBy: userId, updatedAt: new Date() })));
  }
}

/**
 * `keptAt` is when a phone without signal kept the tap: it loses to any change
 * made since, and counts as made then, so later taps from the same phone win.
 */
export async function setStageFinished(
  tx: Pick<Tx, "select" | "update">,
  { siteId, userId, stage, finishedOn, keptAt }: StageEntry & { siteId: string; userId: string; keptAt: Date | null },
): Promise<"saved" | "ignored" | "not_listed"> {
  const now = new Date();
  const at = keptAt && keptAt < now ? keptAt : now;
  const row = and(eq(siteStages.siteId, siteId), eq(siteStages.stage, stage));
  const saved = await tx
    .update(siteStages)
    .set({ finishedOn, updatedBy: userId, updatedAt: at })
    .where(and(row, keptAt ? lte(siteStages.updatedAt, at) : undefined))
    .returning({ id: siteStages.id });
  if (saved.length > 0) return "saved";
  const found = await tx.select({ id: siteStages.id }).from(siteStages).where(row);
  return found.length > 0 ? "ignored" : "not_listed";
}

/** Sites without a list are left out. */
export async function countStagesBySite(siteIds: string[], exec: Executor = db): Promise<Map<string, StageCount>> {
  if (siteIds.length === 0) return new Map();
  const rows = await exec
    .select({
      siteId: siteStages.siteId,
      finished: sql<number>`count(${siteStages.finishedOn})::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(siteStages)
    .where(inArray(siteStages.siteId, siteIds))
    .groupBy(siteStages.siteId);
  return new Map(rows.map(({ siteId, finished, total }) => [siteId, { finished, total }]));
}

/** How many sites have the stage on their list. Deleted sites do not count, as for entries. */
export async function countStageLists(exec: Executor, stage: string): Promise<number> {
  const [row] = await exec
    .select({ n: sql<number>`count(*)::int` })
    .from(siteStages)
    .innerJoin(sites, eq(sites.siteId, siteStages.siteId))
    .where(and(eq(siteStages.stage, stage), eq(sites.isDeleted, false)));
  return row.n;
}
