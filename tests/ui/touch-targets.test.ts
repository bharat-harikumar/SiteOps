import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

// F20. The header's buttons were once 36px. The iOS and Android guidance floor
// is 44px, and these are the controls a site supervisor taps with gloves on.
describe("header touch targets", () => {
  const source = readFileSync(
    path.resolve(__dirname, "..", "..", "components/app-shell/AppHeader.tsx"),
    "utf8",
  );

  // IconButton is 44px by construction (components/ui/primitives.test.ts).
  test("back and search are IconButtons, alerts and profile IconLinks", () => {
    expect(source.match(/<IconButton\b/g)).toHaveLength(2);
    expect(source.match(/<IconLink\b/g)).toHaveLength(2);
    expect(source).not.toMatch(/<button\b/);
  });
});
