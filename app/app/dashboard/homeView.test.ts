import { describe, expect, it } from "vitest";

import type { SiteOperationSummary } from "@/lib/db/queries/entries";

import { passFacts, spendColumns } from "./homeView";

const days = (spends: number[]) => spends.map((spend, index) => ({ date: `2026-12-${18 + index}`, spend }));

describe("spendColumns", () => {
  it("names each day and marks today", () => {
    const columns = spendColumns(days([1, 2, 3, 4, 5, 6, 7]), "2026-12-24");
    expect(columns.map((column) => column.label)).toEqual(["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Today"]);
    expect(columns.map((column) => Boolean(column.current))).toEqual([false, false, false, false, false, false, true]);
    expect(columns[6]).toMatchObject({ key: "2026-12-24", value: 7 });
  });

  it("never marks another day as today", () => {
    expect(spendColumns(days([0, 0]), "2026-12-30").some((column) => column.current)).toBe(false);
  });
});

describe("passFacts", () => {
  const part = (todayCount: number, todaySpend: number | null, totalSpend: number | null) => ({
    todayCount, todaySpend, totalCount: todayCount, totalSpend,
  });
  const summary: SiteOperationSummary = {
    labour: part(2, 1000, 60_000), material: part(1, 500.5, 10_000), machinery: part(0, 0, 0),
    expense: part(1, 40, 0), incident: part(1, null, null),
  };

  it("adds up every type, incidents included in the count only", () => {
    expect(passFacts(summary, "140000.00")).toEqual({ entriesToday: 5, spentToday: 1540.5, budgetUsed: 50 });
  });

  it.each([null, "0", "0.00", "", "abc"])("has no budget share for budget %j", (budget) => {
    expect(passFacts(summary, budget).budgetUsed).toBeNull();
  });

  it("says when the budget is overrun", () => {
    expect(passFacts(summary, "50000").budgetUsed).toBe(140);
  });
});
