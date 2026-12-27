import { describe, expect, it } from "vitest";

import { countStages, currentStage, isCatchAll, isQuiet, progressOf, quietFor, suggestStages } from "./progress";

const listed = (stage: string, lastDate: string | null, finishedOn: string | null = null) => ({ stage, lastDate, finishedOn });

describe("progressOf", () => {
  it.each([
    ["no list", "In Progress", 0, 0, null],
    ["nothing finished yet", "In Progress", 0, 4, 0],
    ["some finished", "In Progress", 13, 15, 87],
    ["all finished", "Blocked", 4, 4, 100],
    ["one of many still open never reads as done", "In Progress", 299, 300, 99],
    ["completed with stages open", "Completed", 1, 4, 100],
    ["completed without a list", "Completed", 0, 0, 100],
  ] as const)("%s", (_name, status, finished, total, percent) => {
    expect(progressOf(status, { finished, total })).toBe(percent);
  });
});

it("counts only finished stages, not started ones", () => {
  expect(countStages([listed("A", "2026-12-01", "2026-12-01"), listed("B", "2026-12-20"), listed("C", null)])).toEqual({
    finished: 1,
    total: 3,
  });
});

describe("currentStage", () => {
  it("is the unfinished stage worked on last", () => {
    expect(
      currentStage([listed("A", "2026-12-26", "2026-12-26"), listed("B", "2026-12-10"), listed("C", "2026-12-20"), listed("D", null)]),
    ).toBe("C");
  });
  it("is nothing when no unfinished stage has been started", () => {
    expect(currentStage([listed("A", "2026-12-26", "2026-12-26"), listed("D", null)])).toBeNull();
  });
});

describe("isQuiet", () => {
  it.each([
    ["13 days", "2026-12-14", "2026-12-27", false],
    ["14 days", "2026-12-13", "2026-12-27", true],
    ["14 days, but nothing newer on the site", "2026-12-13", "2026-12-13", false],
    ["never started", null, "2026-12-27", false],
  ])("%s", (_name, last, siteLast, quiet) => {
    expect(isQuiet(last, siteLast, "2026-12-27")).toBe(quiet);
  });
});

it("says how long in whole weeks", () => {
  expect(quietFor("2026-12-13", "2026-12-27")).toBe("2 weeks");
  expect(quietFor("2026-12-01", "2026-12-27")).toBe("3 weeks");
});

it("suggests started stages, and quiet ones as finished on their last day", () => {
  const choices = [
    { stage: "Basement", lastDate: "2026-08-31" },
    { stage: "Plastering", lastDate: "2026-12-27" },
    { stage: "Brick", lastDate: null },
  ];
  expect(suggestStages(choices, "2026-12-27", "2026-12-27")).toEqual([
    { stage: "Basement", on: true, finishedOn: "2026-08-31" },
    { stage: "Plastering", on: true, finishedOn: null },
    { stage: "Brick", on: false, finishedOn: null },
  ]);
});

it("knows the catch-all stage however it is typed", () => {
  expect([" other ", "Other", "Others work"].map(isCatchAll)).toEqual([true, true, false]);
});
