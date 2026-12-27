import { describe, expect, it } from "vitest";
import {
  buildCategorySummaries,
  entryMatchesSearch,
  buildGroupedRows,
  entrySuccessDestination,
  buildMaterialQuantityTotals,
  formatDeployed,
} from "./categoryView";

const m = (over: Record<string, unknown>) => ({
  materialEntryId: Math.random().toString(), materialType: "Metals", workStage: "Foundation",
  quantity: "1", cost: "100", date: "2026-07-10", createdAt: "2026-07-10T00:00:00Z", ...over,
});

describe("buildCategorySummaries", () => {
  it("groups material by materialType (ignores work-stage) with count/spend/last-activity", () => {
    const entries = [
      m({ materialType: "Metals", cost: "100", date: "2026-07-10" }),
      m({ materialType: "Metals", workStage: "Slab", cost: "50", date: "2026-07-12" }),
      m({ materialType: "Cement", cost: "30", date: "2026-07-11" }),
    ];
    const out = buildCategorySummaries(entries as any, "material");
    const metals = out.find((c) => c.key === "Metals")!;
    expect(metals.count).toBe(2);
    expect(metals.totalSpend).toBe(150);
    expect(metals.lastActivity).toBe("2026-07-12");
    expect(out.map((c) => c.key).sort()).toEqual(["Cement", "Metals"]);
  });
});

describe("entryMatchesSearch", () => {
  it("matches remarks case-insensitively", () => {
    expect(entryMatchesSearch(m({ remarks: "Site A delivery" }) as any, "material", "delivery")).toBe(true);
  });
  it("matches amount as text", () => {
    expect(entryMatchesSearch(m({ cost: "1500" }) as any, "material", "1500")).toBe(true);
  });
  it("empty query matches everything", () => {
    expect(entryMatchesSearch(m({}) as any, "material", "")).toBe(true);
  });
  it("non-match returns false", () => {
    expect(entryMatchesSearch(m({ remarks: "abc", cost: "10" }) as any, "material", "zzz")).toBe(false);
  });
});

describe("buildGroupedRows", () => {
  it("renders each entry as its own independent card for every spend type", () => {
    const entries = [
      { expenseEntryId: "e1", category: "Materials", amount: "100", date: "2026-07-10", createdAt: "2026-07-10T01:00:00Z" },
      { expenseEntryId: "e2", category: "Materials", amount: "200", date: "2026-07-10", createdAt: "2026-07-10T02:00:00Z" },
    ];
    const { groupedRows, totalSpend } = buildGroupedRows(entries as any, "expense", "newest");
    const day = groupedRows.find((g) => g.date === "2026-07-10")!;
    expect(day.rows).toHaveLength(2);          // NOT visually merged
    expect(day.rows.every((r) => r.editable)).toBe(true);
    expect(totalSpend).toBe(300);
  });
});

describe("buildGroupedRows within-day order", () => {
  const day = [
    { expenseEntryId: "e1", id: 1, category: "Materials", amount: "100", date: "2026-07-10", createdAt: "2026-07-10T09:00:00Z" },
    { expenseEntryId: "e2", id: 2, category: "Materials", amount: "200", date: "2026-07-10", createdAt: "2026-07-10T12:00:00Z" },
    { expenseEntryId: "e3", id: 3, category: "Materials", amount: "400", date: "2026-07-10", createdAt: "2026-07-10T17:00:00Z" },
  ];
  const ids = (rows: { primary: Record<string, unknown> }[]) => rows.map((r) => r.primary.expenseEntryId);

  it("shows the latest entry of a day first by default", () => {
    const { groupedRows } = buildGroupedRows(day as any, "expense", "newest");
    expect(ids(groupedRows[0].rows)).toEqual(["e3", "e2", "e1"]);
  });

  it("flips the day's entries to oldest first under the oldest sort", () => {
    const { groupedRows } = buildGroupedRows(day as any, "expense", "oldest");
    expect(ids(groupedRows[0].rows)).toEqual(["e1", "e2", "e3"]);
  });

  it("keeps running totals accumulating oldest to newest whatever the display order", () => {
    for (const sort of ["newest", "oldest"]) {
      const { runningTotals } = buildGroupedRows(day as any, "expense", sort);
      expect(runningTotals.get("e1")).toBe(100);
      expect(runningTotals.get("e2")).toBe(300);
      expect(runningTotals.get("e3")).toBe(700);
    }
  });
});

describe("entrySuccessDestination", () => {
  it("routes a created material to its category detail with highlight", () => {
    const entry = { materialEntryId: "m1", materialType: "Ready Mix" };
    expect(entrySuccessDestination(entry as any, "material", "s1")).toBe(
      "/app/sites/s1/operations/material/Ready%20Mix?highlight=m1",
    );
  });
  it("routes expense by category", () => {
    const entry = { expenseEntryId: "e1", category: "Materials" };
    expect(entrySuccessDestination(entry as any, "expense", "s1")).toBe(
      "/app/sites/s1/operations/expense/Materials?highlight=e1",
    );
  });
  it("falls back to site page when siteId missing", () => {
    expect(entrySuccessDestination({} as any, "expense", "")).toBe("/app/dashboard");
  });
});

describe("buildMaterialQuantityTotals", () => {
  it("returns no groups for no entries", () => {
    expect(buildMaterialQuantityTotals([])).toEqual([]);
  });

  it("sums a single unit", () => {
    const entries = [m({ quantity: "25", unit: "BAG" }), m({ quantity: 50, unit: "BAG" })];
    expect(buildMaterialQuantityTotals(entries as any)).toEqual([{ unit: "BAG", total: 75 }]);
  });

  it("keeps every unit's total instead of hiding them when units differ", () => {
    const entries = [
      m({ quantity: "10", unit: "BAG" }),
      m({ quantity: "20", unit: "BAG" }),
      m({ quantity: "5", unit: "kg" }),
    ];
    expect(buildMaterialQuantityTotals(entries as any)).toEqual([
      { unit: "BAG", total: 30 },
      { unit: "KG", total: 5 },
    ]);
  });

  it("treats unit spellings the catalog considers equal as one unit", () => {
    const entries = [m({ quantity: "10", unit: "kg" }), m({ quantity: "15", unit: "kilogram" })];
    expect(buildMaterialQuantityTotals(entries as any)).toEqual([{ unit: "KG", total: 25 }]);
  });

  it("labels a case-variant unit the same way regardless of row order", () => {
    const forward = [m({ quantity: "1", unit: "Bag" }), m({ quantity: "1", unit: "BAG" })];
    const backward = [...forward].reverse();
    expect(buildMaterialQuantityTotals(forward as any)).toEqual(buildMaterialQuantityTotals(backward as any));
  });

  it("gives entries without a unit their own group instead of spoiling the rest", () => {
    const entries = [m({ quantity: "25", unit: "BAG" }), m({ quantity: "50", unit: "" }), m({ quantity: "5", unit: null })];
    expect(buildMaterialQuantityTotals(entries as any)).toEqual([
      { unit: null, total: 55 },
      { unit: "BAG", total: 25 },
    ]);
  });

  it("counts a zero quantity instead of silently dropping the entry", () => {
    expect(buildMaterialQuantityTotals([m({ quantity: "0", unit: "BAG" })] as any)).toEqual([{ unit: "BAG", total: 0 }]);
  });

  it("skips invalid and negative quantities without producing NaN", () => {
    const entries = [
      m({ quantity: "25", unit: "BAG" }),
      m({ quantity: "invalid", unit: "BAG" }),
      m({ quantity: -10, unit: "BAG" }),
      m({ quantity: null, unit: "BAG" }),
      m({ quantity: Infinity, unit: "BAG" }),
    ];
    expect(buildMaterialQuantityTotals(entries as any)).toEqual([{ unit: "BAG", total: 25 }]);
  });

  it("avoids floating point drift", () => {
    const entries = [m({ quantity: "0.1", unit: "M3" }), m({ quantity: "0.2", unit: "M3" })];
    expect(buildMaterialQuantityTotals(entries as any)).toEqual([{ unit: "M3", total: 0.3 }]);
  });
});

describe("formatDeployed", () => {
  it("shows the bare count when no target is set", () => {
    expect(formatDeployed(13, null)).toBe("13");
  });
  it("shows count / target with a rounded percent", () => {
    expect(formatDeployed(13, 60)).toBe("13 / 60 (22%)");
  });
  it("lets progress run past 100%", () => {
    expect(formatDeployed(65, 60)).toBe("65 / 60 (108%)");
  });
  it("omits the percent for a zero target instead of dividing by zero", () => {
    expect(formatDeployed(0, 0)).toBe("0 / 0");
  });
});

describe("buildCategorySummaries order", () => {
  const entries = [
    { materialType: "Steel", cost: "900", date: "2026-12-01" },
    { materialType: "Cement", cost: "100", date: "2026-12-20" },
    { materialType: "Sand", cost: "500", date: "2026-12-10" },
  ];
  it.each([
    [undefined, "Steel,Sand,Cement"],
    ["highest_spend", "Steel,Sand,Cement"],
    ["lowest_spend", "Cement,Sand,Steel"],
    ["newest", "Cement,Sand,Steel"],
    ["oldest", "Steel,Sand,Cement"],
  ])("%s", (sort, names) => {
    expect(buildCategorySummaries(entries as any, "material", sort).map((item) => item.key).join()).toBe(names);
  });
});
