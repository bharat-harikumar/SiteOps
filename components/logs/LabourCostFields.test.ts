import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ENTRY_FIELD_CONSTRAINTS } from "@/lib/entryTypes/constraints";

import type { ValidationFailure } from "./EntryForm.validate";
import { LabourCostFields } from "./LabourCostFields";

const html = (splitLabour: boolean, values: Record<string, unknown>, fieldError: ValidationFailure | null = null) =>
  renderToStaticMarkup(createElement(LabourCostFields, { splitLabour, values, update: () => {}, fieldError }));
const inputTag = (out: string, id: string) => out.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? "";

describe("LabourCostFields", () => {
  it("shows one Labour box with a live total for ordinary work types", () => {
    const out = html(false, { peopleCount: "5", wagePerHead: "900" });
    for (const text of ["Labour", "Count", "Salary Amount (per person)", "₹900", "Entry total", "₹4,500"]) {
      expect(out).toContain(text);
    }
    expect(out).not.toMatch(/Mason|Helper/);
  });

  it("keeps the required rule and limits of the two saved fields", () => {
    const out = html(false, {});
    for (const name of ["peopleCount", "wagePerHead"] as const) {
      const tag = inputTag(out, `field-${name}`);
      const { min, max, step } = ENTRY_FIELD_CONSTRAINTS[name];
      expect(tag).toContain('required=""');
      expect(tag).toContain(`min="${min}"`);
      expect(tag).toContain(`max="${max}"`);
      expect(tag).toContain(`step="${step}"`);
    }
  });

  it("shows an error once, under the input it belongs to", () => {
    const out = html(false, {}, { field: "wagePerHead", message: "Salary is required" });
    expect(out.match(/role="alert"/g)).toHaveLength(1);
    expect(out.indexOf("Salary is required")).toBeGreaterThan(out.indexOf('id="field-wagePerHead"'));
  });

  it("puts a count error between the count and salary inputs", () => {
    const out = html(false, {}, { field: "peopleCount", message: "Count is required" });
    expect(out.indexOf("Count is required")).toBeGreaterThan(out.indexOf('id="field-peopleCount"'));
    expect(out.indexOf("Count is required")).toBeLessThan(out.indexOf('id="field-wagePerHead"'));
  });

  it("keeps the Mason and Helper boxes for split work types", () => {
    const out = html(true, { masonCount: "2", masonSalaryAmount: "1300", helperCount: "2", helperSalaryAmount: "1100" });
    expect(out).toContain("Mason");
    expect(out).toContain("Helper");
    expect(inputTag(out, "split-masonCount")).not.toContain("required");
    expect(inputTag(out, "split-helperCount")).not.toBe("");
    expect(out).toContain('id="field-masonCount"');
    expect(out).toContain("₹4,800");
  });
});
