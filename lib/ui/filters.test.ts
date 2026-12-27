import { describe, expect, it } from "vitest";

import { activeFilters, filterQuery, inOrder, quickDates, startValues, toggleChoice, type FilterField } from "./filters";

const KINDS = ["labour", "material", "expense"].map((value) => ({ value, label: value.toUpperCase() }));
const FIELDS: FilterField[] = [
  { kind: "dates" },
  { kind: "many", key: "types", label: "Kinds", options: KINDS },
  { kind: "one", key: "workStage", label: "Stage", start: "", options: [{ value: "", label: "All stages" }] },
  { kind: "one", key: "sort", label: "Order", start: "newest", options: [{ value: "newest", label: "Newest" }, { value: "oldest", label: "Oldest first" }] },
];
const none = startValues(FIELDS);
const today = "2026-12-27"; // A Sunday.

describe("filters", () => {
  it("has nothing on, and no query, before anyone chooses", () => {
    expect(none).toEqual({ from: "", to: "", types: "", workStage: "", sort: "newest" });
    expect(activeFilters(FIELDS, none, today)).toEqual([]);
    expect(activeFilters(FIELDS, {}, today)).toEqual([]);
    expect(filterQuery(FIELDS, none)).toBe("");
  });

  it("names each filter in force, and removes only that one", () => {
    const values = { from: "2026-12-01", to: "2026-12-05", types: "labour,expense", workStage: "Roof, east", sort: "oldest" };
    const active = activeFilters(FIELDS, values, today);
    // A stage since renamed still shows, and a comma in a name does not split it.
    expect(active.map((item) => item.label)).toEqual(["1 to 5 December", "LABOUR, EXPENSE", "Roof, east", "Oldest first"]);
    expect(active[0].without).toEqual({ ...values, from: "", to: "" });
    expect(active[1].without).toEqual({ ...values, types: "" });
    expect(active[3].without).toEqual({ ...values, sort: "newest" });
    expect(new URLSearchParams(filterQuery(FIELDS, values)).get("workStage")).toBe("Roof, east");
  });

  it("turns dates picked the wrong way round", () => {
    expect(inOrder({ from: "2026-12-09", to: "2026-12-01", sort: "x" })).toEqual({ from: "2026-12-01", to: "2026-12-09", sort: "x" });
    expect(inOrder({ from: "2026-12-09", to: "" })).toEqual({ from: "2026-12-09", to: "" });
  });

  it("treats all choices, and no choice, as no filter", () => {
    expect(toggleChoice("", "expense", KINDS)).toBe("expense");
    expect(toggleChoice("expense", "labour", KINDS)).toBe("labour,expense");
    expect(toggleChoice("labour,expense", "material", KINDS)).toBe("");
    expect(toggleChoice("expense", "expense", KINDS)).toBe("");
  });

  it.each([
    [today, "2026-12-21", "2026-12-01", ["2026-11-01", "2026-11-30"]],
    ["2027-01-04", "2027-01-04", "2027-01-01", ["2026-12-01", "2026-12-31"]], // A Monday, over a new year.
    ["2028-03-01", "2028-02-28", "2028-03-01", ["2028-02-01", "2028-02-29"]], // After a leap day.
  ])("knows the quick dates on %s", (now, monday, first, lastMonth) => {
    const dates = Object.fromEntries(quickDates(now).map(({ label, from, to }) => [label, [from, to]]));
    expect(dates["This week"]).toEqual([monday, now]);
    expect(dates["This month"]).toEqual([first, now]);
    expect(dates["Last month"]).toEqual(lastMonth);
    expect(dates["All dates"]).toEqual(["", ""]);
  });
});
