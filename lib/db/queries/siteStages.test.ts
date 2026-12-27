import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";

import { CatalogChangedError } from "@/lib/catalog/lockCatalogMembers";
import { categories, siteStages, sites, subcategories } from "@/lib/db/schema";
import { describeDb, seedSite, withRollback } from "@/lib/db/testing";

import { countStageLists, countStagesBySite, getStageList, saveStageList, setStageFinished } from "./siteStages";

type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];

/** A site and four catalog stages, in this order, with names no other test has. */
async function seed(tx: Tx) {
  const site = await seedSite(tx);
  const tag = randomUUID().slice(0, 8);
  const [category] = await tx
    .insert(categories)
    .values({ name: "Work Stage" })
    .onConflictDoUpdate({ target: categories.name, set: { name: "Work Stage" } })
    .returning();
  // Later letters first, so catalog order and name order differ.
  const [first, second, third, inactive] = ["D", "C", "B", "A"].map((letter) => `${letter}_${tag}`);
  await tx.insert(subcategories).values(
    [first, second, third, inactive].map((name, sortOrder) => ({
      categoryId: category.categoryId,
      name,
      sortOrder: 9000 + sortOrder,
      isActive: name !== inactive,
    })),
  );
  const save = (stages: [string, string | null][], noStages = false) =>
    saveStageList(tx, { ...site, stages: stages.map(([stage, finishedOn]) => ({ stage, finishedOn })), noStages });
  const finish = (stage: string, finishedOn: string | null, keptAt: Date | null = null) =>
    setStageFinished(tx, { ...site, stage, finishedOn, keptAt });
  return { ...site, first, second, third, inactive, save, finish, list: () => getStageList(site.siteId, tx) };
}

describeDb("saveStageList", () => {
  it("lists stages in catalog order with the finish dates given", async () => {
    await withRollback(async (tx) => {
      const { first, second, save, list } = await seed(tx);
      await save([[second, null], [first, "2026-10-11"]]);
      expect(await list()).toEqual([{ stage: first, finishedOn: "2026-10-11" }, { stage: second, finishedOn: null }]);
    });
  });

  it("keeps a listed stage's finish date, whatever the new list says of it", async () => {
    await withRollback(async (tx) => {
      const { first, second, third, save, list } = await seed(tx);
      await save([[first, "2026-10-11"], [second, null]]);
      await save([[first, null], [second, "2026-01-01"], [third, null]]);
      expect(await list()).toEqual([
        { stage: first, finishedOn: "2026-10-11" },
        { stage: second, finishedOn: null },
        { stage: third, finishedOn: null },
      ]);
    });
  });

  it("drops what is left out", async () => {
    await withRollback(async (tx) => {
      const { first, second, save, list } = await seed(tx);
      await save([[first, "2026-10-11"], [second, null]]);
      await save([[second, null]]);
      expect(await list()).toEqual([{ stage: second, finishedOn: null }]);
    });
  });

  it("refuses a stage the catalog no longer offers, but keeps one already listed", async () => {
    await withRollback(async (tx) => {
      const { siteId, userId, first, inactive, save, list } = await seed(tx);
      await tx.insert(siteStages).values({ siteId, stage: inactive, updatedBy: userId });
      await save([[inactive, null], [first, null]]);
      expect((await list()).map((row) => row.stage)).toEqual([first, inactive]);
      await expect(save([[inactive, null], ["Made up", null]])).rejects.toBeInstanceOf(CatalogChangedError);
    });
  });

  it("settles a site as having no stages, until some are chosen", async () => {
    await withRollback(async (tx) => {
      const { siteId, first, save } = await seed(tx);
      const settled = async () => (await tx.select().from(sites).where(eq(sites.siteId, siteId)))[0].noStages;
      await save([], true);
      expect(await settled()).toBe(true);
      await save([[first, null]]);
      expect(await settled()).toBe(false);
    });
  });
});

describeDb("setStageFinished", () => {
  it("finishes a stage and opens it again", async () => {
    await withRollback(async (tx) => {
      const { first, save, finish, list } = await seed(tx);
      await save([[first, null]]);
      expect(await finish(first, "2026-12-03")).toBe("saved");
      expect(await list()).toEqual([{ stage: first, finishedOn: "2026-12-03" }]);
      expect(await finish(first, null)).toBe("saved");
      expect(await list()).toEqual([{ stage: first, finishedOn: null }]);
    });
  });

  it("says when the stage is not on the list", async () => {
    await withRollback(async (tx) => {
      const { first, second, save, finish } = await seed(tx);
      await save([[first, null]]);
      expect(await finish(second, "2026-12-03")).toBe("not_listed");
    });
  });

  it("ignores a kept tap older than someone's later change", async () => {
    await withRollback(async (tx) => {
      const { first, save, finish, list } = await seed(tx);
      await save([[first, null]]);
      expect(await finish(first, "2026-12-03", new Date(Date.now() - 60_000))).toBe("ignored");
      expect(await list()).toEqual([{ stage: first, finishedOn: null }]);
    });
  });

  it("applies two taps kept one after the other, both in turn", async () => {
    await withRollback(async (tx) => {
      const { siteId, first, save, finish, list } = await seed(tx);
      await save([[first, null]]);
      await tx.update(siteStages).set({ updatedAt: new Date(Date.now() - 3_600_000) }).where(eq(siteStages.siteId, siteId));
      expect(await finish(first, "2026-12-03", new Date(Date.now() - 120_000))).toBe("saved");
      expect(await finish(first, null, new Date(Date.now() - 60_000))).toBe("saved");
      expect(await list()).toEqual([{ stage: first, finishedOn: null }]);
    });
  });

  it("does not let a phone whose clock runs ahead block later changes", async () => {
    await withRollback(async (tx) => {
      const { siteId, first, save, finish } = await seed(tx);
      await save([[first, null]]);
      await finish(first, "2026-12-03", new Date(Date.now() + 86_400_000));
      const [row] = await tx.select().from(siteStages).where(eq(siteStages.siteId, siteId));
      expect(row.updatedAt.getTime()).toBeLessThanOrEqual(Date.now());
    });
  });
});

describeDb("counting", () => {
  it("counts finished and all stages per site, leaving out sites without a list", async () => {
    await withRollback(async (tx) => {
      const { siteId, first, second, save } = await seed(tx);
      const other = await seedSite(tx);
      await save([[first, "2026-12-03"], [second, null]]);
      const counts = await countStagesBySite([siteId, other.siteId], tx);
      expect([...counts]).toEqual([[siteId, { finished: 1, total: 2 }]]);
      expect((await countStagesBySite([], tx)).size).toBe(0);
    });
  });

  it("counts the lists a stage is on, except on deleted sites", async () => {
    await withRollback(async (tx) => {
      const { siteId, first, save } = await seed(tx);
      await save([[first, null]]);
      expect(await countStageLists(tx, first)).toBe(1);
      await tx.execute(sql`update sites set is_deleted = true where site_id = ${siteId}::uuid`);
      expect(await countStageLists(tx, first)).toBe(0);
    });
  });
});
