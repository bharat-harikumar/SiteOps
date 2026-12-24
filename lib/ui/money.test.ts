import { expect, test } from "vitest";

import { compactRupees, formatRupees } from "./money";

test.each([
  [0, "0"], [950, "950"], [1000, "1K"], [7650, "7.7K"], [99_940, "99.9K"], [99_960, "1L"],
  [184_500, "1.8L"], [9_999_999, "1Cr"], [24_000_000, "2.4Cr"],
])("%d is short for %s", (value, text) => expect(compactRupees(value)).toBe(text));

test("full amounts use Indian grouping", () => expect(formatRupees(123456789)).toBe("₹12,34,56,789"));
