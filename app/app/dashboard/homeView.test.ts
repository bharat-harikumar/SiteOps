import { describe, expect, it } from "vitest";

import type { SiteOperationSummary } from "@/lib/db/queries/entries";

import { budgetUsed, spendColumns, listedSites } from "./homeView";

const days = (spends: number[]) => spends.map((spend, index) => ({ date: `2026-12-${18 + index}`, spend }));

describe("spendColumns", () => {
  it("shows the last five days and marks today", () => {
    const columns = spendColumns(days([1, 2, 3, 4, 5, 6, 7]), "2026-12-24");
    expect(columns.map((column) => column.label)).toEqual(["Sun", "Mon", "Tue", "Wed", "Today"]);
    expect(columns.map((column) => Boolean(column.current))).toEqual([false, false, false, false, true]);
    expect(columns[4]).toMatchObject({ key: "2026-12-24", value: 7 });
  });

  it("never marks another day as today", () => {
    expect(spendColumns(days([0, 0]), "2026-12-30").some((column) => column.current)).toBe(false);
  });
});

describe("budgetUsed", () => {
  const part = (totalSpend: number | null) => ({ todayCount: 0, todaySpend: null, totalCount: 0, totalSpend });
  const summary: SiteOperationSummary = {
    labour: part(60_000), material: part(10_000), machinery: part(0), expense: part(0), incident: part(null),
  };

  it.each([["140000.00", 50], ["50000", 140]])("of budget %s is %i%%", (budget, percent) => {
    expect(budgetUsed(summary, budget)).toBe(percent);
  });

  it.each([null, "0", "0.00", "", "abc"])("is unknown for budget %j", (budget) => {
    expect(budgetUsed(summary, budget)).toBeNull();
  });
});

describe("listedSites", () => {
  const sites = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const ids = (narrowed: boolean, list = sites) => listedSites(list, "a", narrowed).map(({ id }) => id);

  it("leaves out the site already shown on the pass above", () => expect(ids(false)).toEqual(["b", "c"]));
  it("shows every match once someone filters or searches", () => expect(ids(true)).toEqual(["a", "b", "c"]));
  it("has no rows when the only site is on the pass", () => expect(ids(false, [{ id: "a" }])).toEqual([]));
});
