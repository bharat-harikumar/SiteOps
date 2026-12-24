import { expect, test, type Page } from "@playwright/test";

// Production service worker (npm run build): the three behaviours behind the
// "stuck at the logo" / shared-phone fixes. Requests the WORKER makes are
// intercepted with context.route (Chromium reports service-worker traffic).

async function installWorker(page: Page) {
  await page.goto("/auth/sign-in");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
}

test("a stalled page load shows the offline page after the deadline instead of hanging", async ({
  page,
  context,
}) => {
  await installWorker(page);
  // The worker's network fetch for this page never answers (signal dropped).
  await context.route("**/app/dashboard**", (route) => {
    if (route.request().serviceWorker()) return; // never fulfil: a stalled link
    return route.continue();
  });
  const started = Date.now();
  await page.goto("/app/dashboard", { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Can’t reach SiteOps" })
    .or(page.getByRole("heading", { name: "Can't reach SiteOps" }))).toBeVisible({ timeout: 25_000 });
  const elapsed = Date.now() - started;
  expect(elapsed).toBeGreaterThanOrEqual(9_000); // waited for a slow server first
  expect(elapsed).toBeLessThan(20_000); // but not for ever
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("a different user signing in clears the previous user's cached pages and data", async ({
  page,
}) => {
  await installWorker(page);
  const seed = () =>
    page.evaluate(async () => {
      for (const name of ["siteops-pages-v1", "siteops-pages-v2", "pages-rsc", "apis", "siteops-api-v1", "static-js-assets"]) {
        const cache = await caches.open(name);
        await cache.put(new URL("/seed-" + name, location.origin), new Response("x"));
      }
    });
  const present = () =>
    page.evaluate(async () => {
      const out: Record<string, boolean> = {};
      for (const name of ["siteops-pages-v1", "siteops-pages-v2", "pages-rsc", "apis", "siteops-api-v1", "static-js-assets"]) {
        out[name] = Boolean(await (await caches.open(name)).match(new URL("/seed-" + name, location.origin)));
      }
      return out;
    });
  const authChanged = async (userId: string | null) => {
    await page.evaluate((id) => {
      navigator.serviceWorker.controller!.postMessage({ type: "AUTH_CHANGED", userId: id });
    }, userId);
    await page.waitForTimeout(500);
  };

  await authChanged("user-a");
  await seed();
  await authChanged("user-a"); // same user again (token refresh, page reload)
  expect(await present()).toEqual({
    "siteops-pages-v1": true, "siteops-pages-v2": true, "pages-rsc": true, apis: true, "siteops-api-v1": true, "static-js-assets": true,
  });

  await authChanged("user-b"); // someone else on the same phone
  expect(await present()).toEqual({
    "siteops-pages-v1": false, "siteops-pages-v2": false, "pages-rsc": false, apis: false, "siteops-api-v1": false,
    "static-js-assets": true, // shared assets stay
  });

  // The owner survives a worker restart: it is persisted, not in memory only.
  const stored = await page.evaluate(async () =>
    (await (await caches.open("siteops-meta-v1")).match("/__siteops/current-user"))?.text(),
  );
  expect(stored).toBe("user-b");

  await seed();
  await authChanged(null); // sign-out
  expect((await present())["siteops-pages-v1"]).toBe(false);
});

test("admin API answers are never stored on the device", async ({ page, context }) => {
  await installWorker(page);
  await context.route("**/api/admin/users", (route) =>
    route.request().serviceWorker()
      ? route.fulfill({ status: 200, contentType: "application/json", body: '{"success":true,"data":[{"email":"x"}]}' })
      : route.continue(),
  );
  const status = await page.evaluate(async () => (await fetch("/api/admin/users")).status);
  expect(status).toBe(200);
  const cached = await page.evaluate(async () => {
    const hits: string[] = [];
    for (const name of await caches.keys()) {
      for (const req of await (await caches.open(name)).keys()) {
        if (new URL(req.url).pathname.startsWith("/api/admin")) hits.push(`${name}:${req.url}`);
      }
    }
    return hits;
  });
  expect(cached).toEqual([]);
});

test("normal page loads and auth redirects still work through the worker", async ({ page }) => {
  await installWorker(page);
  // Logged out: the proxy redirects a protected page to sign-in. The worker's
  // navigation handler must pass that redirect through, not break it.
  const response = await page.goto("/app/dashboard");
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveURL(/\/auth\/sign-in$/);
  await expect(page.locator("input[type=email]")).toBeVisible();
  // And the offline page itself is reachable directly (public, precached).
  await page.goto("/~offline");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

// The redesign's update: pages kept by the old version link to styles that no
// longer exist, so they must go. Everything else on the phone stays.
test("an update drops the old version's pages and nothing else", async ({ page }) => {
  // From a page without app code: signed out, the app itself would clear these
  // caches and hide the result.
  await page.goto("/manifest.json");
  const pages = ["siteops-pages-v1", "pages", "pages-rsc", "pages-rsc-prefetch"];
  const kept = ["siteops-api-v1", "siteops-meta-v1", "static-js-assets"];
  await page.evaluate(async (names) => {
    for (const name of names) await (await caches.open(name)).put("/seed", new Response("old"));
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  }, [...pages, ...kept]);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
  const left = await page.evaluate(async (names) => {
    const found: string[] = [];
    for (const name of names) if (await caches.match("/seed", { cacheName: name })) found.push(name);
    return found;
  }, [...pages, ...kept]);
  expect(left).toEqual(kept);
});
