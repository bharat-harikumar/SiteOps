import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { deleteLabourTargets, lockCategoryItems, rewriteEntryNames } from "@/lib/catalog/rewriteEntryNames";
import {
  categories,
  expenseEntries,
  labourEntries,
  labourTargets,
  machineryEntries,
  materialEntries,
  siteStages,
  subcategories,
} from "@/lib/db/schema";
import { describeDb, seedSite, withRollback } from "@/lib/db/testing";

describeDb("rewriteEntryNames", () => {
  it("rewrites the category's own column in every source table and nothing else", async () => {
    await withRollback(async (tx) => {
      const { userId, siteId } = await seedSite(tx);
      // Unique sentinels: this tx still sees committed production rows.
      const tag = userId.slice(0, 8);
      const from = `OLD_${tag}`;
      const to = `NEW_${tag}`;
      const other = `OTHER_${tag}`;
      const base = { siteId, createdBy: userId, date: "2026-06-22" };

      await tx.insert(materialEntries).values([
        { ...base, materialType: "Cement", quantity: "1", workStage: from },
        { ...base, materialType: "Cement", quantity: "1", workStage: other },
      ]);
      await tx.insert(labourEntries).values([
        { ...base, workType: "Mason", peopleCount: 1, workStage: from },
        // Same text in a DIFFERENT column must be left alone: "Work Stage"
        // rewrites work_stage only, never work_type.
        { ...base, workType: from, peopleCount: 1, workStage: other },
      ]);
      await tx.insert(machineryEntries).values({
        ...base, equipmentType: "Hitachi", count: 1, totalCost: "1", workStage: from,
      });
      await tx.insert(expenseEntries).values({
        ...base, category: "Misc", description: "d", amount: "1", workStage: from,
      });

      const rewritten = await rewriteEntryNames(tx, "Work Stage", from, to);

      expect(rewritten).toBe(4);
      const stages = async (table: typeof materialEntries | typeof labourEntries | typeof machineryEntries | typeof expenseEntries) =>
        (await tx.select({ s: table.workStage }).from(table)).map((r) => r.s);
      expect(await stages(materialEntries)).toEqual(expect.arrayContaining([to, other]));
      expect(await stages(materialEntries)).not.toContain(from);
      expect(await stages(labourEntries)).not.toContain(from);
      expect(await stages(machineryEntries)).not.toContain(from);
      expect(await stages(expenseEntries)).not.toContain(from);
      const labourTypes = (await tx.select({ t: labourEntries.workType }).from(labourEntries)).map((r) => r.t);
      expect(labourTypes).toContain(from); // work_type untouched
    });
  });

  it("returns 0 and writes nothing for an unknown category", async () => {
    await withRollback(async (tx) => {
      expect(await rewriteEntryNames(tx, "No Such Category", "a", "b")).toBe(0);
    });
  });
});

describeDb("rewriteEntryNames: labour targets", () => {
  type Target = { workType: string; workerTarget: number | null; helperTarget: number | null };
  // Seeds one site's targets, renames `from` to `to`, returns what is stored after.
  const after = (
    categoryName: string,
    from: string,
    to: string,
    targets: Target[],
  ) =>
    withRollback(async (tx) => {
      const { siteId } = await seedSite(tx);
      await tx.insert(labourTargets).values(targets.map((t) => ({ siteId, ...t })));
      await rewriteEntryNames(tx, categoryName, from, to);
      return tx
        .select({
          workType: labourTargets.workType,
          workerTarget: labourTargets.workerTarget,
          helperTarget: labourTargets.helperTarget,
        })
        .from(labourTargets)
        .where(eq(labourTargets.siteId, siteId))
        .orderBy(labourTargets.workType);
    });
  const target = (workType: string, workerTarget: number | null, helperTarget: number | null = null) => ({
    workType, workerTarget, helperTarget,
  });

  it("moves the target to the new name and leaves other work types alone", async () => {
    expect(await after("Labour", "T_old", "T_new", [target("T_old", 60), target("T_other", 5)])).toEqual([
      target("T_new", 60), target("T_other", 5),
    ]);
  });

  it("keeps the helper target between split types and drops it on an ordinary one", async () => {
    expect(await after("Labour", "Plastering", "Brick work", [target("Plastering", 60, 40)])).toEqual([
      target("Brick work", 60, 40),
    ]);
    // Ordinary types have no helpers: a hidden helper target would make a blank
    // row look set and win a later merge.
    expect(await after("Labour", "Plastering", "T_new", [target("Plastering", 60, 40)])).toEqual([
      target("T_new", 60),
    ]);
  });

  it("keeps the surviving type's target when both have one", async () => {
    expect(await after("Labour", "T_old", "T_new", [target("T_old", 60), target("T_new", 25)])).toEqual([
      target("T_new", 25),
    ]);
  });

  it("does not let a blank target on the surviving type win", async () => {
    expect(await after("Labour", "T_old", "T_new", [target("T_old", 60), target("T_new", null)])).toEqual([
      target("T_new", 60),
    ]);
  });

  it("leaves targets alone when another category's item has the same name", async () => {
    expect(await after("Work Stage", "T_old", "T_new", [target("T_old", 60)])).toEqual([target("T_old", 60)]);
  });

  it("keeps the target when the name does not change", async () => {
    expect(await after("Labour", "T_old", "T_old", [target("T_old", 60)])).toEqual([target("T_old", 60)]);
  });
});

describeDb("rewriteEntryNames: site stage lists", () => {
  // One site's list as [stage, finished on]; `from` becomes `to`; returns what is stored after.
  const after = (categoryName: string, from: string, to: string, list: [string, string | null][]) =>
    withRollback(async (tx) => {
      const { siteId } = await seedSite(tx);
      await tx.insert(siteStages).values(list.map(([stage, finishedOn]) => ({ siteId, stage, finishedOn })));
      await rewriteEntryNames(tx, categoryName, from, to);
      const rows = await tx.select().from(siteStages).where(eq(siteStages.siteId, siteId)).orderBy(siteStages.stage);
      return rows.map((row) => [row.stage, row.finishedOn]);
    });

  it("moves the stage and its finish date to the new name", async () => {
    expect(await after("Work Stage", "S_old", "S_new", [["S_old", "2026-10-11"], ["S_other", null]])).toEqual([
      ["S_new", "2026-10-11"],
      ["S_other", null],
    ]);
  });

  it.each([
    ["both finished: the later date", "2026-10-11", "2026-11-02", "2026-11-02"],
    ["only the merged one finished", "2026-10-11", null, null],
    ["only the kept one finished", null, "2026-11-02", null],
  ])("joins two stages of one list, %s", async (_name, from, to, joined) => {
    expect(await after("Work Stage", "S_old", "S_new", [["S_old", from], ["S_new", to]])).toEqual([["S_new", joined]]);
  });

  it("leaves lists alone when another category's item has the same name", async () => {
    expect(await after("Labour", "S_old", "S_new", [["S_old", null]])).toEqual([["S_old", null]]);
  });

  it("keeps the stage when the name does not change", async () => {
    expect(await after("Work Stage", "S_old", "S_old", [["S_old", "2026-10-11"]])).toEqual([["S_old", "2026-10-11"]]);
  });
});

describeDb("deleteLabourTargets", () => {
  it("deletes only the named work type's targets", async () => {
    await withRollback(async (tx) => {
      const { siteId } = await seedSite(tx);
      await tx.insert(labourTargets).values([
        { siteId, workType: "T_gone", workerTarget: 60 },
        { siteId, workType: "T_kept", workerTarget: 5 },
      ]);
      await deleteLabourTargets(tx, "T_gone");
      const rows = await tx.select({ t: labourTargets.workType }).from(labourTargets).where(eq(labourTargets.siteId, siteId));
      expect(rows).toEqual([{ t: "T_kept" }]);
    });
  });
});

describeDb("lockCategoryItems", () => {
  it("returns every item of the category (active and inactive) and no other category's", async () => {
    await withRollback(async (tx) => {
      const tag = randomUUID().slice(0, 8);
      const [cat] = await tx.insert(categories).values({ name: `Cat_${tag}` }).returning();
      const [otherCat] = await tx.insert(categories).values({ name: `OtherCat_${tag}` }).returning();
      await tx.insert(subcategories).values([
        { categoryId: cat.categoryId, name: `A_${tag}`, isActive: true },
        { categoryId: cat.categoryId, name: `B_${tag}`, isActive: false },
        { categoryId: otherCat.categoryId, name: `C_${tag}` },
      ]);

      const items = await lockCategoryItems(tx, cat.categoryId);

      expect(items.map((i) => i.name).sort()).toEqual([`A_${tag}`, `B_${tag}`]);
      expect(items.find((i) => i.name === `B_${tag}`)?.isActive).toBe(false);
    });
  });
});
