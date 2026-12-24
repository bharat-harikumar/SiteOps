import { globSync, readFileSync } from "node:fs";

// Every colour, corner and shadow comes from app/styles. One stray palette class
// looks right in one theme and unreadable in the other.
const RULES: [name: string, pattern: RegExp][] = [
  ["a Tailwind palette colour", /\b(?:bg|text|border|ring|from|via|to|fill|stroke|divide|outline|placeholder|accent|caret|decoration|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+/],
  ["black or white", /\b(?:bg|text|border|ring)-(?:black|white)\b/],
  ["a hex colour", /#[0-9a-fA-F]{6}\b/],
  ["backdrop blur", /backdrop-blur/],
  ["a one-off shadow", /shadow-\[/],
  ["a one-off corner", /rounded-\[/],
  ["a viewport unit that ignores the browser bar", /\d(?:vh)\]|\b(?:min-)?h-screen\b/],
  ["the removed motion package", /from ["']motion\b/],
];
const SOURCES = globSync("{app,components,lib/ui}/**/*.{ts,tsx}")
  .filter((file) => !file.includes(".test.") && !file.startsWith("app/api"))
  .map((file) => [file, readFileSync(file, "utf8")] as const);

test.each(RULES)("no file uses %s", (_, pattern) => {
  const found = SOURCES.flatMap(([file, source]) =>
    source
      .split("\n")
      .filter((line) => pattern.test(line) && !line.includes("STATUS_BAR_COLOR") && !/^\s*(\/\/|\*)/.test(line))
      .map((line) => `${file}: ${line.trim()}`),
  );
  expect(found).toEqual([]);
});

test("no text is smaller than 13px", () => {
  const small = SOURCES.flatMap(([file, source]) =>
    [...source.matchAll(/text-\[([\d.]+)(px|rem)\]/g)]
      .filter(([, size, unit]) => Number(size) * (unit === "rem" ? 16 : 1) < 13)
      .map(([match]) => `${file}: ${match}`),
  );
  expect(small).toEqual([]);
});

test("the backup of the old screens is never shipped", () => {
  expect(SOURCES.filter(([, source]) => source.includes("archive/original-ui"))).toEqual([]);
});
