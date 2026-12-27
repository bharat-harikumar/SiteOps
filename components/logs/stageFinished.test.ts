import { describe, expect, it } from "vitest";

import { finishedChange, finishedSwitch } from "./stageFinished";

const LIST = [{ stage: "Plastering", finishedOn: null }, { stage: "Basement", finishedOn: "2026-12-03" }];
const TODAY = "2026-12-27";

describe("finishedSwitch", () => {
  it.each([
    ["an open stage", "Plastering", null, { on: false, label: "Plastering is finished" }],
    ["an open stage switched on", "Plastering", { stage: "Plastering", on: true }, { on: true, label: "Plastering is finished" }],
    ["a finished stage", "Basement", null, { on: true, label: "Finished 3 December" }],
    ["a finished stage switched off", "Basement", { stage: "Basement", on: false }, { on: false, label: "Basement is finished" }],
    ["a stage not on the list", "Parapet", null, null],
    ["no stage chosen", "", null, null],
    ["another stage chosen after switching on", "Basement", { stage: "Plastering", on: true }, { on: true, label: "Finished 3 December" }],
  ])("%s", (_name, stage, choice, shown) => {
    expect(finishedSwitch(LIST, stage, choice, TODAY)).toEqual(shown);
  });

  it("reads naturally for one finished today", () => {
    expect(finishedSwitch([{ stage: "A", finishedOn: TODAY }], "A", null, TODAY)?.label).toBe("Finished today");
  });
});

describe("finishedChange", () => {
  it.each([
    ["nothing touched", "Plastering", null, null],
    ["switched on", "Plastering", { stage: "Plastering", on: true }, { stage: "Plastering", finishedOn: "2026-12-26" }],
    ["switched on and off again", "Plastering", { stage: "Plastering", on: false }, null],
    ["opened again", "Basement", { stage: "Basement", on: false }, { stage: "Basement", finishedOn: null }],
    ["switched off and on again: keeps its first date", "Basement", { stage: "Basement", on: true }, null],
    ["stage changed after switching on", "Basement", { stage: "Plastering", on: true }, null],
    ["not on the list", "Parapet", { stage: "Parapet", on: true }, null],
  ])("%s", (_name, stage, choice, change) => {
    expect(finishedChange(LIST, stage, choice, "2026-12-26")).toEqual(change);
  });
});
