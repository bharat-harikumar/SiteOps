import { describe, expect, it } from "vitest";

import { needsLocalSummary, weekCrew } from "./weekCrew";

const TODAY = "2026-03-02";
const row = (date: string, peopleCount: number, masonCount: number | null = null, helperCount: number | null = null) => ({
  date, peopleCount, masonCount, helperCount,
});

describe("weekCrew", () => {
  it("always returns seven days ending today, 0 where nobody was logged", () => {
    const { items } = weekCrew([], TODAY);
    expect(items.map((item) => item.date)).toEqual([
      "2026-02-24", "2026-02-25", "2026-02-26", "2026-02-27", "2026-02-28", "2026-03-01", TODAY,
    ]);
    expect(items.every((item) => item.people === 0)).toBe(true);
  });

  it("counts masons and helpers for split rows, and people for the rest", () => {
    const { items } = weekCrew([row(TODAY, 5, 2, 3), row(TODAY, 4), row("2026-03-01", 0, 1, null)], TODAY);
    expect(items.at(-1)?.people).toBe(9);
    expect(items.at(-2)?.people).toBe(1);
  });

  it("ignores rows outside the week", () => {
    expect(weekCrew([row("2026-02-23", 9), row("2026-03-03", 9)], TODAY).items.every((item) => item.people === 0)).toBe(true);
  });

  it("says when the list was cut at 200 rows, since the totals would be short", () => {
    const rows = (count: number) => Array.from({ length: count }, () => row(TODAY, 1));
    expect(weekCrew(rows(199), TODAY).capped).toBe(false);
    expect(weekCrew(rows(200), TODAY).capped).toBe(true);
  });
});

describe("needsLocalSummary", () => {
  it("is true only while the phone and the server disagree on the date", () => {
    // 3 am on 25 December in India is still the 24th for the server.
    expect(needsLocalSummary("2026-12-25", new Date("2026-12-24T21:30:00Z"))).toBe(true);
    expect(needsLocalSummary("2026-12-25", new Date("2026-12-25T00:30:00Z"))).toBe(false);
    expect(needsLocalSummary(null, new Date())).toBe(false);
  });
});
