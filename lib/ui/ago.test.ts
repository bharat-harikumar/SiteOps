import { expect, it } from "vitest";

import { ago } from "./ago";

const now = new Date(2026, 11, 24, 12, 0);

it.each([
  [new Date(2026, 11, 24, 11, 59, 50), "just now"],
  [new Date(2026, 11, 24, 12, 5), "just now"], // A phone clock a little slow.
  [new Date(2026, 11, 24, 11, 48), "12 min ago"],
  [new Date(2026, 11, 24, 11, 0), "1 hour ago"],
  [new Date(2026, 11, 22, 12, 0), "2 days ago"],
  [new Date(2026, 11, 3), "3 December"],
  [new Date(2025, 11, 3), "3 December 2025"],
])("%s is %s", (date, text) => {
  expect(ago(date, now)).toBe(text);
});

it("says nothing for a broken date", () => {
  expect(ago("nonsense", now)).toBe("");
});
