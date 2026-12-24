import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import { clearUserData, isUserDataCache, USER_DATA_CACHES } from "./userCaches";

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

describe("isUserDataCache", () => {
  // Any version: after a rollback this code must still clear a newer page cache.
  it.each([...USER_DATA_CACHES, "siteops-pages-v1", "siteops-pages-v2", "siteops-pages-v10", "siteops-api-v1", "siteops-api-v2"])(
    "%s belongs to one user",
    (name) => expect(isUserDataCache(name)).toBe(true),
  );

  it.each(["siteops-meta-v1", "static-js-assets", "serwist-precache-v2-https://siteops.test/", "my-siteops-pages-v1"])(
    "%s does not",
    (name) => expect(isUserDataCache(name)).toBe(false),
  );
});

describe("clearUserData", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("deletes the user caches that exist and nothing else", async () => {
    const existing = new Set(["siteops-pages-v2", "pages-rsc", "siteops-meta-v1", "static-js-assets"]);
    vi.stubGlobal("caches", {
      keys: async () => [...existing],
      delete: async (name: string) => existing.delete(name),
    });
    await clearUserData();
    expect([...existing]).toEqual(["siteops-meta-v1", "static-js-assets"]);
  });
});
