import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CountInput } from "../CountInput";
import { CapsuleBars } from "./CapsuleBars";
import { Dial } from "./Dial";
import { ProgressBar } from "./ProgressBar";
import { StackBar } from "./StackBar";
import { TapeScale } from "./TapeScale";

const html = <P extends object>(component: ComponentType<P>, props: P) =>
  renderToStaticMarkup(createElement(component, props));

describe("marks", () => {
  it.each([
    ["Dial", html(Dial, { percent: 22, label: "Masons deployed: 13 / 60 (22%)", value: "22%" })],
    ["ProgressBar", html(ProgressBar, { percent: 22, label: "Masons deployed: 13 / 60 (22%)" })],
    ["TapeScale", html(TapeScale, { percent: 22, label: "Masons deployed: 13 / 60 (22%)" })],
  ])("%s is one picture with a sentence for a name", (_, out) => {
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Masons deployed: 13 / 60 (22%)"');
  });

  it("a dial over 100% says the real figure while the arc stops at full", () => {
    const out = html(Dial, { percent: 140, label: "Budget used: 140%", value: "140%" });
    expect(out).toContain(">140%<");
    expect(out).toContain('stroke-dasharray="100 100"');
  });

  it("a dial at zero draws no arc", () => {
    expect(html(Dial, { percent: 0, label: "Progress: 0%", value: "0%" })).not.toContain("stroke-dasharray");
  });

  it("all zeros draw empty tracks, never NaN", () => {
    const zero = [{ key: "a", label: "A", value: 0 }, { key: "b", label: "B", value: 0 }];
    for (const out of [
      html(StackBar, { parts: zero, label: "Cost by stage" }),
      html(CapsuleBars, { items: zero.map((part) => ({ ...part, display: "₹0" })), label: "Spend per day" }),
    ]) {
      expect(out).not.toMatch(/NaN|Infinity/);
    }
  });

  it("columns are a list: each has its label and figure as text", () => {
    const out = html(CapsuleBars, {
      label: "Spend per day",
      items: [
        { key: "1", label: "Mon", value: 5, display: "₹5" },
        { key: "2", label: "Tue", value: 10, display: "₹10", current: true },
      ],
    });
    expect(out.match(/<li/g)).toHaveLength(2);
    for (const text of ["Mon", "₹5", "Tue", "₹10", "height:50%", "height:100%"]) expect(out).toContain(text);
  });
});

describe("CountInput", () => {
  const base = { id: "field-peopleCount", label: "Count", onChange: () => {}, rules: { min: 1, max: 9999, step: 1, required: true } };
  const count = (value: string, more = {}) => html(CountInput, { ...base, value, ...more });
  const numberTag = (out: string) => out.match(/<input[^>]*type="number"[^>]*>/)?.[0] ?? "";
  const buttonTag = (out: string, name: string) => out.match(new RegExp(`<button[^>]*aria-label="${name}[^>]*>`))?.[0] ?? "";

  it("keeps the field's id, rules and an empty value as they are", () => {
    const tag = numberTag(count(""));
    for (const attribute of ['id="field-peopleCount"', 'min="1"', 'max="9999"', 'step="1"', 'required=""', 'value=""', 'inputMode="numeric"']) {
      expect(tag).toContain(attribute);
    }
  });

  it("cannot go below min or above max", () => {
    expect(buttonTag(count("1"), "One fewer")).toContain('disabled=""');
    expect(buttonTag(count("2"), "One fewer")).not.toContain('disabled=""');
    expect(buttonTag(count("9999"), "One more")).toContain('disabled=""');
    expect(buttonTag(count("9998"), "One more")).not.toContain('disabled=""');
  });

  it("never stops + without a max, and allows + but not − on an empty field", () => {
    expect(buttonTag(count("50000", { rules: { min: 0, step: 1 } }), "One more")).not.toContain('disabled=""');
    expect(buttonTag(count(""), "One more")).not.toContain('disabled=""');
    expect(buttonTag(count(""), "One fewer")).toContain('disabled=""');
  });

  it("shows a numbered slider only when asked, and only where it makes sense", () => {
    expect(count("4")).not.toContain('type="range"');
    const out = count("4", { slider: true });
    expect(out).toContain('type="range"');
    for (const label of ["0", "5", "10", "15", "20"]) expect(out).toContain(`>${label}<`);
    for (const value of ["3.5", "-2", "1001"]) expect(count(value, { slider: true })).not.toContain('type="range"');
    expect(count("", { slider: true })).toContain('type="range"');
  });
});
