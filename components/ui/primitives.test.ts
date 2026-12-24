import { HardHat, Search } from "lucide-react";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Button, IconButton } from "./Button";
import { Field, TextArea, TextInput } from "./Field";
import { ListRow } from "./ListRow";
import { Segmented } from "./Segmented";
import { StatusTag } from "./StatusTag";
import { IconTile } from "./Surface";
import { EmptyState, ErrorNotice } from "./page-primitives";

const html = <P extends object>(component: ComponentType<P>, props: P) =>
  renderToStaticMarkup(createElement(component, props));
const tag = (out: string, name: string) => out.match(new RegExp(`<${name}\\b[^>]*>`))?.[0] ?? "";

describe("Button", () => {
  it("does not submit a form by accident", () => {
    expect(tag(html(Button, { children: "Save" }), "button")).toContain('type="button"');
    expect(tag(html(Button, { children: "Save", type: "submit" }), "button")).toContain('type="submit"');
  });

  it("cannot be tapped twice while loading, and says it is busy", () => {
    const button = tag(html(Button, { children: "Save", loading: true }), "button");
    expect(button).toContain("disabled");
    expect(button).toContain('aria-busy="true"');
  });
});

describe("IconButton", () => {
  it("has a name and a 44px target", () => {
    const button = tag(html(IconButton, { label: "Search", icon: Search }), "button");
    expect(button).toContain('aria-label="Search"');
    expect(button).toMatch(/\bsize-11\.5\b/);
  });
});

describe("Field", () => {
  it.each([
    ["input", TextInput],
    ["textarea", TextArea],
  ])("ties the label, hint and error to the %s", (name, Control) => {
    const out = html(Field, {
      id: "wage",
      label: "Wage",
      required: true,
      hint: "Per person",
      error: "Enter a wage",
      children: createElement(Control as typeof TextInput, { id: "wage" }),
    });
    expect(tag(out, "label")).toContain('for="wage"');
    const control = tag(out, name);
    expect(control).toContain('aria-invalid="true"');
    const described = control.match(/aria-describedby="([^"]+)"/)?.[1].split(" ") ?? [];
    expect(described).toHaveLength(2);
    for (const id of described) expect(out).toContain(`id="${id}"`);
    expect(out).toMatch(/role="alert"[^>]*>Enter a wage/);
  });

  it("adds nothing when there is no hint or error", () => {
    const out = html(Field, { id: "a", label: "A", children: createElement(TextInput, { id: "a" }) });
    expect(out).not.toMatch(/aria-describedby|aria-invalid|role="alert"/);
  });
});

describe("ListRow", () => {
  it("keeps action buttons outside the link", () => {
    const out = html(ListRow, {
      title: "Brickwork",
      href: "/app/logs/1",
      actions: createElement(IconButton, { label: "Delete", icon: Search }),
    });
    const link = out.match(/<a\b[\s\S]*?<\/a>/)?.[0] ?? "";
    expect(link).toContain("Brickwork");
    expect(link).not.toContain("<button");
    expect(out).toContain('aria-label="Delete"');
  });

  it("is a button for onClick, and plain text for neither", () => {
    expect(html(ListRow, { title: "A", onClick: () => {} })).toContain("<button");
    expect(html(ListRow, { title: "A" })).not.toMatch(/<button|<a\b/);
  });
});

describe("StatusTag", () => {
  it.each(["active", "blocked", "pending", "done"] as const)("%s is told by words, not only a dot", (tone) => {
    const out = html(StatusTag, { tone, children: "In Progress" });
    expect(out).toContain("In Progress");
    expect(out).toMatch(/aria-hidden="true"/);
  });
});

describe("Segmented", () => {
  it("marks exactly one option and names the group", () => {
    const out = html(Segmented, {
      label: "Period",
      value: "7d",
      onChange: () => {},
      options: [{ value: "7d", label: "7 days" }, { value: "30d", label: "30 days" }],
    });
    expect(out).toMatch(/role="group"[^>]*aria-label="Period"/);
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(out.match(/aria-pressed="false"/g)).toHaveLength(1);
  });
});

describe("page states", () => {
  it("hides decorative icons from screen readers", () => {
    expect(html(IconTile, { icon: HardHat })).toContain('aria-hidden="true"');
  });

  it("offers a retry only when there is one", () => {
    expect(html(ErrorNotice, { message: "Not loaded" })).not.toContain("<button");
    expect(html(ErrorNotice, { message: "Not loaded", onRetry: () => {} })).toContain("Try again");
  });

  it("shows the hint and action of an empty list", () => {
    const out = html(EmptyState, { title: "No sites yet", hint: "Add your first site", action: "Go" });
    for (const text of ["No sites yet", "Add your first site", "Go"]) expect(out).toContain(text);
  });
});
