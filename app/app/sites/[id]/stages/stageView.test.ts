import { describe, expect, it } from "vitest";

import { costByType, stageSpan, workDone } from "./stageView";

describe("stageSpan", () => {
  it.each([
    ["2026-11-02", "2026-12-24", "2 Nov to today"],
    ["2026-09-14", "2026-10-31", "14 Sep to 31 Oct"],
    ["2025-12-30", "2026-01-02", "30 Dec 2025 to 2 Jan"],
    ["2026-10-31", "2026-10-31", "31 Oct"],
    ["2026-12-24", "2026-12-24", "Today"],
    [null, null, "No dates"],
  ])("%s to %s is %s", (first, last, text) => {
    expect(stageSpan(first, last, "2026-12-24")).toBe(text);
  });
});

describe("workDone", () => {
  const row = {
    entryType: "labour" as const, name: "Brick work", entryCount: 3, quantity: null, unit: null, headCount: null,
    spend: 1, masonCount: null, masonSalary: null, helperCount: null, helperSalary: null, otSpend: null,
  };
  it.each([
    [{ masonCount: 42, helperCount: 71 }, "42 masons, 71 helpers"],
    [{ masonCount: 1, helperCount: 0 }, "1 mason"],
    [{ headCount: 49 }, "49 people"],
    [{ quantity: 13500, unit: "nos" }, "13,500 nos"],
    [{}, "3 entries"],
  ])("%o is %s", (part, text) => {
    expect(workDone({ ...row, ...part })).toBe(text);
  });
});

it("adds each kind of cost over all stages, in a fixed order", () => {
  const stage = (labour: number, material: number) => ({ byType: { labour, material, machinery: 0, expense: 0 } });
  expect(costByType([stage(1, 2), stage(3, 4)]).map((part) => part.value)).toEqual([4, 6, 0, 0]);
});
