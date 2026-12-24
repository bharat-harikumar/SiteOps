import { readFileSync } from "node:fs";

import { STATUS_BAR_COLOR } from "@/lib/ui/theme";

// WCAG contrast of every token pair the design uses, in both themes. Surfaces
// are gradients, so text must pass on each end.
const css = readFileSync("app/styles/tokens.css", "utf8");

function tokensOf(theme: "light" | "dark"): Record<string, string> {
  const block = css.match(new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`))?.[1];
  if (!block) throw new Error(`No ${theme} block in tokens.css`);
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, hex]) => [name, hex]));
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const SURFACES = ["page", "card", "card-low", "well"];
const PAIRS: [foreground: string, background: string, minimum: number][] = [
  ...SURFACES.flatMap((surface): [string, string, number][] => [
    ...["ink", "ink-muted", "accent-text", "danger", "warning"].map((text): [string, string, number] => [text, surface, 4.5]),
    ["field-line", surface, 3],
    // The owner's honey, a little under 3:1 in light. Allowed because nothing is
    // told by it alone: every bar, dial and dot has its figure or word beside it.
    ["viz", surface, 2.5],
  ]),
  ["on-accent", "accent", 4.5],
  ["on-accent", "accent-edge", 4.5],
  ["accent-text", "accent-soft", 4.5],
  ["danger", "danger-soft", 4.5],
  ["warning", "warning-soft", 4.5],
  ["on-tile", "tile", 4.5],
  ["on-tile", "tile-edge", 4.5],
  ["tile-viz", "tile", 3],
];

describe.each(["light", "dark"] as const)("%s theme", (theme) => {
  test.each(PAIRS)("%s on %s is at least %s:1", (foreground, background, minimum) => {
    const tokens = tokensOf(theme);
    const [a, b] = [tokens[foreground], tokens[background]].map(luminance);
    const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    expect(contrast).toBeGreaterThanOrEqual(minimum);
  });
});

test("both themes define the same tokens", () => {
  expect(Object.keys(tokensOf("light")).sort()).toEqual(Object.keys(tokensOf("dark")).sort());
});

test("the status bar has one colour in CSS, the page head and the install manifest", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  expect(css).toContain(`--status-bar: ${STATUS_BAR_COLOR};`);
  expect(manifest.theme_color).toBe(STATUS_BAR_COLOR);
  expect(manifest.background_color).toBe(STATUS_BAR_COLOR);
});
