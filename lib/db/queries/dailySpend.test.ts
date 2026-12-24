import { eq } from "drizzle-orm";
import { expect, it } from "vitest";

import { dailySpend } from "@/lib/db/queries/dailySpend";
import { siteOperationSummary } from "@/lib/db/queries/entries";
import { expenseEntries, labourEntries, machineryEntries, materialEntries, sites } from "@/lib/db/schema";
import { describeDb, seedSite, withRollback } from "@/lib/db/testing";

const TO = "2020-03-02"; // A leap-year week that no other data uses.
const WEEK = ["2020-02-25", "2020-02-26", "2020-02-27", "2020-02-28", "2020-02-29", "2020-03-01", TO];

describeDb("dailySpend", () => {
  type Tx = Parameters<Parameters<typeof withRollback>[0]>[0];
  const expense = (tx: Tx, siteId: string, createdBy: string, date: string, amount: string) =>
    tx.insert(expenseEntries).values({ siteId, createdBy, date, category: "Misc", description: "x", amount });

  it("returns seven days, oldest first, with 0 for days without entries", async () => {
    await withRollback(async (tx) => {
      const { userId } = await seedSite(tx);
      const { days } = await dailySpend(tx, { id: userId, role: "Supervisor" }, TO);
      expect(days).toEqual(WEEK.map((date) => ({ date, spend: 0 })));
    });
  });

  it("agrees with the site page for the same day, overtime included", async () => {
    await withRollback(async (tx) => {
      const { userId, siteId } = await seedSite(tx);
      const base = { siteId, createdBy: userId, date: TO };
      await tx.insert(labourEntries).values([
        { ...base, workType: "A", peopleCount: 2, wagePerHead: "500.00", otTotalAmount: "150.00" },
        { ...base, workType: "B", peopleCount: 5, masonCount: 2, masonSalaryAmount: "900.00", helperCount: 3, helperSalaryAmount: "600.50" },
      ]);
      await tx.insert(materialEntries).values({ ...base, materialType: "M", quantity: "1", cost: "300.50" });
      await tx.insert(machineryEntries).values({ ...base, equipmentType: "E", count: 1, totalCost: "750.00" });
      await expense(tx, siteId, userId, TO, "40.00");

      const { days } = await dailySpend(tx, { id: userId, role: "Supervisor" }, TO);
      const site = await siteOperationSummary(tx, siteId, TO);
      const expected = [site.labour, site.material, site.machinery, site.expense].reduce(
        (sum, part) => sum + (part.todaySpend ?? 0),
        0,
      );
      expect(expected).toBeCloseTo(1000 + 150 + 1800 + 1801.5 + 300.5 + 750 + 40, 2);
      expect(days.at(-1)).toEqual({ date: TO, spend: expect.closeTo(expected, 2) });
    });
  });

  it("counts day 1 to 7 of the week and nothing outside it", async () => {
    await withRollback(async (tx) => {
      const { userId, siteId } = await seedSite(tx);
      for (const date of ["2020-02-24", WEEK[0], TO, "2020-03-03"]) await expense(tx, siteId, userId, date, "10.00");
      const { days } = await dailySpend(tx, { id: userId, role: "Supervisor" }, TO);
      expect(days.map((day) => day.spend)).toEqual([10, 0, 0, 0, 0, 0, 10]);
    });
  });

  it("shows a supervisor only their own sites, and an admin every active site", async () => {
    await withRollback(async (tx) => {
      const mine = await seedSite(tx);
      const other = await seedSite(tx);
      const archived = await seedSite(tx);
      const deleted = await seedSite(tx);
      await tx.update(sites).set({ archivedAt: new Date() }).where(eq(sites.siteId, archived.siteId));
      await tx.update(sites).set({ isDeleted: true }).where(eq(sites.siteId, deleted.siteId));
      await expense(tx, mine.siteId, mine.userId, TO, "1.00");
      await expense(tx, other.siteId, other.userId, TO, "20.00");
      await expense(tx, archived.siteId, archived.userId, TO, "300.00");
      await expense(tx, deleted.siteId, deleted.userId, TO, "4000.00");

      const today = async (id: string, role: string) => (await dailySpend(tx, { id, role }, TO)).days.at(-1)?.spend;
      expect(await today(mine.userId, "Supervisor")).toBe(1);
      expect(await today(archived.userId, "Supervisor")).toBe(0);
      expect(await today(mine.userId, "Admin")).toBe(21);
      expect(await today(mine.userId, "Unknown")).toBe(1); // Anything but Admin is limited.
    });
  });
});
