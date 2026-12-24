import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EntryDetails } from "./EntryDetails";
import { buildCombinedRows, compareNewestFirst, computeCappedTypes, entryLine, formatQuantityTotals, swapDateRangeIfInverted } from "./entryFormat";

const grouped = {
  labour: [
    { labourEntryId: "l1", date: "2026-07-01", salaryAmount: "1000.00" },
    { labourEntryId: "l2", date: "2026-07-02", salaryAmount: "500.00" },
  ],
  material: [
    { materialEntryId: "m1", date: "2026-07-01", cost: "300.00" },
  ],
  machinery: [] as Array<Record<string, any>>,
  expense: [
    { expenseEntryId: "e1", date: "2026-07-03", amount: "40.00" },
  ],
};

describe("buildCombinedRows", () => {
  it("flattens all 4 spend types into one array with type/id/date/spend", () => {
    const rows = buildCombinedRows(grouped);
    expect(rows).toHaveLength(4);
    expect(rows).toContainEqual(expect.objectContaining({ type: "labour", id: "l1", date: "2026-07-01", spend: 1000 }));
    expect(rows).toContainEqual(expect.objectContaining({ type: "labour", id: "l2", date: "2026-07-02", spend: 500 }));
    expect(rows).toContainEqual(expect.objectContaining({ type: "material", id: "m1", date: "2026-07-01", spend: 300 }));
    expect(rows).toContainEqual(expect.objectContaining({ type: "expense", id: "e1", date: "2026-07-03", spend: 40 }));
  });

  it("never includes an incident row (excluded type entirely)", () => {
    const rows = buildCombinedRows(grouped);
    const types: string[] = rows.map((row) => row.type);
    expect(types).not.toContain("incident");
  });

  it("returns an empty array when every spend type is empty", () => {
    expect(buildCombinedRows({ labour: [], material: [], machinery: [], expense: [] })).toEqual([]);
  });
});

describe("computeCappedTypes", () => {
  it("returns spend types whose list length equals the cap", () => {
    const capped = computeCappedTypes({ labour: [{}, {}], material: [{}], machinery: [], expense: [{}, {}] }, 2);
    expect(capped.sort()).toEqual(["expense", "labour"]);
  });

  it("returns an empty array when no type hits the cap", () => {
    const capped = computeCappedTypes({ labour: [{}], material: [], machinery: [], expense: [] }, 200);
    expect(capped).toEqual([]);
  });
});

describe("swapDateRangeIfInverted", () => {
  it("swaps from/to when from is after to (E3)", () => {
    expect(swapDateRangeIfInverted("2026-07-10", "2026-07-01")).toEqual({
      from: "2026-07-01",
      to: "2026-07-10",
      swapped: true,
    });
  });

  it("leaves an ordered range untouched", () => {
    expect(swapDateRangeIfInverted("2026-07-01", "2026-07-10")).toEqual({
      from: "2026-07-01",
      to: "2026-07-10",
      swapped: false,
    });
  });

  it("does not swap when either bound is empty (open-ended range)", () => {
    expect(swapDateRangeIfInverted("", "2026-07-10")).toEqual({ from: "", to: "2026-07-10", swapped: false });
    expect(swapDateRangeIfInverted("2026-07-10", "")).toEqual({ from: "2026-07-10", to: "", swapped: false });
    expect(swapDateRangeIfInverted("", "")).toEqual({ from: "", to: "", swapped: false });
  });

  it("leaves an equal from/to range untouched", () => {
    expect(swapDateRangeIfInverted("2026-07-10", "2026-07-10")).toEqual({
      from: "2026-07-10",
      to: "2026-07-10",
      swapped: false,
    });
  });
});

describe("EntryDetails — labour overtime", () => {
  const labourHtml = (entry: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(EntryDetails, { type: "labour", date: "Today", entry: { workType: "General", peopleCount: 2, wagePerHead: "600", ...entry } }),
    );

  it("shows the overtime on its own line, as one sum for everyone", () => {
    const html = labourHtml({ otTotalAmount: "400.00" });
    expect(html).toContain("Overtime");
    expect(html).toContain("for everyone together");
    expect(html).toContain("₹400");
  });

  it("includes overtime in the entry total", () => {
    expect(labourHtml({ otTotalAmount: "400.00" })).toContain("₹1,600");
  });

  it("spells out count times pay for each role, so a wage never reads as a total", () => {
    const html = labourHtml({ peopleCount: 0, masonCount: 2, masonSalaryAmount: "1000", helperCount: 1, helperSalaryAmount: "500" });
    for (const text of ["Masons", "₹1,000", "₹2,000", "Helpers", "₹500", "₹2,500"]) expect(html).toContain(text);
  });

  it("hides the overtime line when there is none, a zero amount, or a non-numeric value", () => {
    for (const otTotalAmount of [undefined, null, "0", "0.00", "abc"]) {
      const html = labourHtml({ otTotalAmount });
      expect(html).not.toContain("Overtime");
      expect(html).not.toContain("NaN");
    }
  });
});

describe("entryLine", () => {
  it.each([
    ["labour", { workType: "Brick work", masonCount: 6, helperCount: 1 }, "Brick work", "6 masons, 1 helper"],
    ["labour", { workType: "Shuttering", peopleCount: 7 }, "Shuttering", "7 people"],
    ["material", { materialType: "Cement", quantity: "40.00", unit: "bags" }, "Cement", "40 bags"],
    ["machinery", { equipmentType: "Mixer", count: 1, hoursActive: "6" }, "Mixer", "1 machine, 6 hours"],
    ["expense", { description: "Tea", category: "Food" }, "Tea", "Food"],
    ["incident", { incidentType: "Delay", severity: "High", description: "Rain" }, "Delay", "High, Rain"],
  ] as const)("%s: %o", (type, entry, title, subtitle) => {
    expect(entryLine(entry, type)).toEqual({ title, subtitle });
  });
});

describe("formatQuantityTotals", () => {
  it("returns null when there is nothing to show", () => {
    expect(formatQuantityTotals([])).toBeNull();
  });

  it("shows a single unit plainly", () => {
    expect(formatQuantityTotals([{ unit: "BAG", total: 175 }])).toBe("175.00 BAG");
  });

  it("lists each unit side by side", () => {
    expect(formatQuantityTotals([{ unit: "BAG", total: 120 }, { unit: "KG", total: 5 }])).toBe("120.00 BAG · 5.00 KG");
  });

  it("marks a unit-less group only when other units are present", () => {
    expect(formatQuantityTotals([{ unit: null, total: 75 }])).toBe("75.00");
    expect(formatQuantityTotals([{ unit: "BAG", total: 25 }, { unit: null, total: 5 }])).toBe("25.00 BAG · 5.00 (no unit)");
  });

  it("caps the list and says how many more there are", () => {
    const totals = [
      { unit: "BAG", total: 4 }, { unit: "KG", total: 3 }, { unit: "CFT", total: 2 }, { unit: "Tonne", total: 1 },
    ];
    expect(formatQuantityTotals(totals)).toBe("4.00 BAG · 3.00 KG · 2.00 CFT +1 more");
  });
});


describe("compareNewestFirst", () => {
  it("puts the later createdAt first", () => {
    const morning = { id: 1, createdAt: "2026-07-10T09:00:00Z" };
    const evening = { id: 2, createdAt: "2026-07-10T17:00:00Z" };
    expect([morning, evening].sort(compareNewestFirst)).toEqual([evening, morning]);
  });

  it("breaks a createdAt tie with the higher id first", () => {
    const a = { id: 5, createdAt: "2026-07-10T09:00:00Z" };
    const b = { id: 9, createdAt: "2026-07-10T09:00:00Z" };
    expect([a, b].sort(compareNewestFirst)).toEqual([b, a]);
  });

  it("sorts an entry without createdAt as the oldest", () => {
    const legacy = { id: 99 };
    const dated = { id: 1, createdAt: "2026-07-10T09:00:00Z" };
    expect([legacy, dated].sort(compareNewestFirst)).toEqual([dated, legacy]);
  });
});
