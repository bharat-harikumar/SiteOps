import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ManpowerProgress from "./ManpowerProgress";

const html = (initial: { workers: number; helpers: number; workerTarget: number | null; helperTarget: number | null }, workType = "Plastering") =>
  renderToStaticMarkup(createElement(ManpowerProgress, { siteId: "s1", workType, initial }));

describe("ManpowerProgress", () => {
  it("shows deployed against target with an edit button once a target exists", () => {
    const out = html({ workers: 13, helpers: 7, workerTarget: 60, helperTarget: 40 });
    expect(out).toContain("Masons deployed: 13 / 60 (22%)");
    expect(out).toContain("Helpers deployed: 7 / 40 (18%)");
    expect(out).toContain("counted per day, all dates");
    expect(out).toContain("Edit target");
  });

  it("shows bare counts and a set button when no target exists", () => {
    const out = html({ workers: 13, helpers: 7, workerTarget: null, helperTarget: null });
    expect(out).toContain("Masons deployed: 13<");
    expect(out).toContain("Helpers deployed: 7<");
    expect(out).toContain("Set target");
  });

  it("treats a target with only one role set as an existing target", () => {
    const out = html({ workers: 13, helpers: 7, workerTarget: 60, helperTarget: null });
    expect(out).toContain("Masons deployed: 13 / 60 (22%)");
    expect(out).toContain("Helpers deployed: 7<");
    expect(out).toContain("Edit target");
  });

  it("shows one labour line for work types without masons and helpers", () => {
    const out = html({ workers: 13, helpers: 0, workerTarget: 60, helperTarget: null }, "Shuttering");
    expect(out).toContain("Labour deployed: 13 / 60 (22%)");
    expect(out).toContain("counted per day, all dates");
    expect(out).toContain("Edit target");
    expect(out).not.toMatch(/Mason|Helper/);
  });

  it("shows a bare labour count and a set button when no target exists", () => {
    const out = html({ workers: 13, helpers: 0, workerTarget: null, helperTarget: null }, "Shuttering");
    expect(out).toContain("Labour deployed: 13<");
    expect(out).toContain("Set target");
  });

  // A target left over from a Plastering item renamed to an ordinary type.
  it("ignores a stored helper target on an ordinary work type", () => {
    const out = html({ workers: 13, helpers: 0, workerTarget: null, helperTarget: 40 }, "Shuttering");
    expect(out).toContain("Set target");
  });
});
