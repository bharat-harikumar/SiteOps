import { readFileSync, statSync } from "node:fs";

// Outfit has no rupee sign. Without this one-glyph font, every amount would
// show ₹ in the phone's own font.
describe("fonts", () => {
  test("the rupee font is one small glyph", () => {
    expect(statSync("app/fonts/rupee.woff2").size).toBeLessThan(1536);
  });

  test("the rupee font comes before Outfit, so ₹ is taken from it", () => {
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/--font-sans:\s*var\(--font-rupee\),\s*var\(--font-outfit\)/);
  });

  test("Inter is gone", () => {
    expect(readFileSync("app/layout.tsx", "utf8")).not.toContain("Inter(");
  });
});
