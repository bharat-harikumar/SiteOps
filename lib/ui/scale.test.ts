import { describe, expect, it } from "vitest";

import { clampPercent, countScale } from "./scale";

describe("countScale", () => {
  it("starts at the floor and grows in round steps, with one mark per person while they fit", () => {
    expect(countScale(4)).toEqual({ max: 20, step: 1, labels: [0, 5, 10, 15, 20] });
    expect(countScale(20)).toEqual({ max: 20, step: 1, labels: [0, 5, 10, 15, 20] });
    expect(countScale(35)).toEqual({ max: 40, step: 1, labels: [0, 10, 20, 30, 40] });
    expect(countScale(40, 100)).toEqual({ max: 100, step: 5, labels: [0, 25, 50, 75, 100] });
    expect(countScale(9999).max).toBe(10000);
  });

  it("always has a max the value fits under, whole labels and whole marks", () => {
    for (let value = 0; value <= 1200; value += 1) {
      const { max, step, labels } = countScale(value);
      expect(max).toBeGreaterThanOrEqual(value);
      expect(labels.every(Number.isInteger)).toBe(true);
      expect(max % step).toBe(0);
      expect(max / step).toBeLessThanOrEqual(40);
    }
  });

  it.each([Number.NaN, -3, Number.POSITIVE_INFINITY])("falls back to the floor for %s", (value) => {
    expect(countScale(value).max).toBe(20);
  });
});

describe("clampPercent", () => {
  it.each([[140, 100], [-5, 0], [42.4, 42.4], [null, 0], [undefined, 0], [Number.NaN, 0]])("%s becomes %s", (value, expected) => {
    expect(clampPercent(value)).toBe(expected);
  });
});
