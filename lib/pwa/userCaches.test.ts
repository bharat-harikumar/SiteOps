import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { USER_DATA_CACHES } from "./userCaches";

describe("USER_DATA_CACHES", () => {
  // If @serwist/next renames a cache that can hold a page or API answer, a
  // sign-out would silently stop clearing it. Fail loudly instead.
  it("names every user-data cache @serwist/next's defaultCache creates", () => {
    const worker = readFileSync("node_modules/@serwist/next/dist/index.worker.mjs", "utf8");
    for (const name of ["pages", "pages-rsc", "pages-rsc-prefetch", "apis", "others", "next-data"]) {
      expect(worker).toContain(`"${name}"`);
      expect(USER_DATA_CACHES).toContain(name);
    }
  });

  it("keeps shared static asset caches (same for every user)", () => {
    for (const name of ["static-js-assets", "static-style-assets", "static-font-assets", "next-static-js-assets"]) {
      expect(USER_DATA_CACHES).not.toContain(name);
    }
  });
});
