import { describe, expect, it } from "vitest";

import { buildSiteStages, costByType, stageSpan, stageState, workDone } from "./stageView";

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

describe("buildSiteStages", () => {
  const row = (label: string, lastDate: string, kind: "stage" | "untagged" = "stage") => ({ label, kind, lastDate });
  const rows = [row("Basement", "2026-08-31"), row("Old name", "2026-09-01"), row("Other", "2026-12-20"), row("Not tagged", "2026-12-26", "untagged")];
  const catalog = ["Basement", "Brick", "Other"];

  it("dates each listed stage by its entries, and the site by its latest entry of any kind", () => {
    const list = [{ stage: "Basement", finishedOn: "2026-09-02" }, { stage: "Brick", finishedOn: null }];
    const stages = buildSiteStages({ rows, catalog, list });
    expect(stages.listed).toEqual([
      { stage: "Basement", finishedOn: "2026-09-02", lastDate: "2026-08-31" },
      { stage: "Brick", finishedOn: null, lastDate: null },
    ]);
    expect(stages.lastDate).toBe("2026-12-26");
  });

  it("offers the catalog without the catch-all, and what is listed though no longer offered", () => {
    const { choices } = buildSiteStages({ rows, catalog, list: [{ stage: "Old name", finishedOn: null }] });
    expect(choices).toEqual([
      { stage: "Basement", lastDate: "2026-08-31" },
      { stage: "Brick", lastDate: null },
      { stage: "Old name", lastDate: "2026-09-01" },
    ]);
  });

  it("copes with a site nobody has logged on", () => {
    expect(buildSiteStages({ rows: [], catalog: [], list: [] })).toEqual({ listed: [], choices: [], lastDate: null });
  });
});

describe("stageState", () => {
  const stage = (lastDate: string | null, finishedOn: string | null = null) => ({ stage: "Plastering", lastDate, finishedOn });
  it.each([
    ["finished", stage("2026-10-11", "2026-10-11"), "Finished 11 Oct", "finished"],
    ["worked on today", stage("2026-12-27"), "Working, last today", "working"],
    ["worked on lately", stage("2026-12-20"), "Working, last 20 Dec", "working"],
    ["quiet", stage("2026-12-01"), "No entries for 3 weeks. Finished?", "quiet"],
    ["never worked on", stage(null), "Not started", "waiting"],
  ])("%s", (_name, item, text, kind) => {
    expect(stageState(item, "2026-12-27", "2026-12-27")).toEqual({ text, kind });
  });
  it("does not ask before the phone has said which day it is", () => {
    expect(stageState(stage("2026-12-01"), "2026-12-27", null).kind).toBe("working");
  });
});
