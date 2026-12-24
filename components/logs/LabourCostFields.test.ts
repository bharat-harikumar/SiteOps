import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ENTRY_FIELD_CONSTRAINTS } from "@/lib/entryTypes/constraints";

import type { ValidationFailure } from "./EntryForm.validate";
import { LabourCostFields, labourTotal } from "./LabourCostFields";

const html = (splitLabour: boolean, values: Record<string, unknown>, fieldError: ValidationFailure | null = null) =>
  renderToStaticMarkup(createElement(LabourCostFields, { splitLabour, values, update: () => {}, fieldError }));
const inputTag = (out: string, id: string) => out.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? "";

describe("LabourCostFields", () => {
  it("shows one card of people for ordinary work types", () => {
    const out = html(false, { peopleCount: "5", wagePerHead: "900" });
    for (const text of ["People", "Pay per person"]) expect(out).toContain(text);
    expect(out).not.toMatch(/Mason|Helper/);
    expect(labourTotal(false, { peopleCount: "5", wagePerHead: "900" })).toEqual({
      total: 4500,
      lines: [{ label: "5 people", amount: 4500 }],
    });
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

  it("shows masons and helpers for split work types, and adds both up", () => {
    const values = { masonCount: "2", masonSalaryAmount: "1300", helperCount: "1", helperSalaryAmount: "1100" };
    const out = html(true, values);
    expect(out).toContain("Masons");
    expect(out).toContain("Helpers");
    // EntryForm scrolls to and focuses these ids.
    for (const id of ["split-masonCount", "split-masonSalaryAmount", "split-helperCount", "split-helperSalaryAmount"]) {
      expect(inputTag(out, id), id).not.toBe("");
    }
    expect(inputTag(out, "split-masonCount")).not.toContain("required");
    expect(labourTotal(true, values)).toEqual({
      total: 3700,
      lines: [{ label: "2 masons", amount: 2600 }, { label: "1 helper", amount: 1100 }],
    });
  });

  it("leaves out what was typed for the other kind of crew", () => {
    expect(labourTotal(false, { masonCount: "2", masonSalaryAmount: "1300" }).total).toBe(0);
  });

  it("shows an error about the whole crew once, above both cards", () => {
    const out = html(true, {}, { field: "masonCount", message: "Mason or Helper values are required" });
    expect(out.match(/role="alert"/g)).toHaveLength(1);
    expect(out.indexOf('id="field-masonCount"')).toBeLessThan(out.indexOf('id="split-masonCount"'));
  });
});
