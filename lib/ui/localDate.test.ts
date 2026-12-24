import { describe, expect, it } from "vitest";

import { dayName, rangeName } from "./localDate";

const today = "2026-12-24";

describe("dayName", () => {
  it.each([
    ["2026-12-24", "Today"],
    ["2026-12-23", "Yesterday"],
    ["2026-12-03", "3 December"],
    ["2025-12-24", "24 December 2025"],
    ["Unknown", "No date"],
  ])("%s is %s", (value, text) => expect(dayName(value, today)).toBe(text));

  it("knows yesterday across a year end", () => {
    expect(dayName("2026-12-31", "2027-01-01")).toBe("Yesterday");
  });
});

describe("rangeName", () => {
  it.each([
    ["", "", "All dates"],
    ["2026-12-18", "2026-12-24", "18 to 24 December"],
    ["2026-11-28", "2026-12-03", "28 November to 3 December"],
    ["2025-12-28", "2026-01-03", "28 December 2025 to 3 January"],
    ["2026-12-24", "2026-12-24", "Today"],
    ["2026-12-18", "", "From 18 December"],
    ["", "2026-12-18", "Up to 18 December"],
  ])("%s to %s is %s", (from, to, text) => expect(rangeName(from, to, today)).toBe(text));
});
