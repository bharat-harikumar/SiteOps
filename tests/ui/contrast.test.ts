import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

// F17. Several inputs in this app use their placeholder as the ONLY label, so a
// low-contrast placeholder is not decorative text — it is the field's name.
// Field supervisors read this on phones outdoors.
//
// Measured against the app surface #020617 (WCAG 2.1 relative luminance):
//   slate-600 #475569 → 2.66:1   fails AA (4.5:1)
//   slate-500 #64748b → 4.24:1   fails AA — close, but still under
//   slate-400 #94a3b8 → 7.87:1   passes
//   slate-300 #cbd5e1 → 13.59:1  passes
//
// Both Tailwind spellings are fenced: the `placeholder-*` shorthand and the
// `placeholder:text-*` variant (the global search overlay used the latter,
// which a grep for the shorthand alone silently misses).
const LOW_CONTRAST_PLACEHOLDER = /placeholder-slate-(500|600|700|800|900)\b|placeholder:text-slate-(500|600|700|800|900)\b/;

// Old look, no longer used, kept until the owner says it can go.
const KEPT_FOR_REVERT: string[] = [];

function walkFiles(root: string): string[] {
  const out: string[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) continue;
    for (const name of readdirSync(next)) {
      if (name === ".next" || name === "node_modules" || name === ".git") continue;
      const abs = path.join(next, name);
      if (statSync(abs).isDirectory()) { stack.push(abs); continue; }
      if (!/\.(ts|tsx|css)$/.test(name)) continue;
      out.push(abs);
    }
  }
  return out;
}

describe("placeholder contrast", () => {
  test("no placeholder utility falls below WCAG AA on the app surface", () => {
    const repoRoot = path.resolve(__dirname, "..", "..");
    const files = ["app", "components"].flatMap((part) => {
      try { return walkFiles(path.join(repoRoot, part)); } catch { return []; }
    });

    const offenders = files.filter((file) => {
      const source = readFileSync(file, "utf8");
      return source
        .split("\n")
        .some((line) => !line.trim().startsWith("//") && LOW_CONTRAST_PLACEHOLDER.test(line));
    });

    expect(offenders.map((file) => path.relative(repoRoot, file))).toEqual([]);
  });
});

// F17, second half: 13px is the smallest text anywhere, whatever it says.
describe("type floor", () => {
  test("no file sets text under 13px", () => {
    const repoRoot = path.resolve(__dirname, "..", "..");
    const offenders = ["app", "components"]
      .flatMap((part) => walkFiles(path.join(repoRoot, part)))
      .filter((file) => !KEPT_FOR_REVERT.some((kept) => file.endsWith(kept)))
      .filter((file) =>
        [...readFileSync(file, "utf8").matchAll(/text-\[([\d.]+)(px|rem)\]/g)].some(
          ([, size, unit]) => Number(size) * (unit === "rem" ? 16 : 1) < 13,
        ),
      );
    expect(offenders.map((file) => path.relative(repoRoot, file))).toEqual([]);
  });
});
