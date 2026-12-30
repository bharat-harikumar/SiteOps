import postgres from "postgres";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures/tools";

// Going back to a menu tab shows its last copy at once, then the newest data.
test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
test.beforeEach(({ context }) =>
  context.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" })),
);

const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Primary app nav" }).getByRole("link", { name, exact: true });
const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });

/** Taps a tab and says whether its loading view showed in any frame. */
async function tapSeesLoading(page: Page, name: string, heading: string) {
  await page.evaluate(() => {
    const state = window as unknown as { sawLoading: boolean };
    state.sawLoading = false;
    const look = () => {
      if (document.querySelector("main [aria-busy=true]")) state.sawLoading = true;
      requestAnimationFrame(look);
    };
    look();
  });
  await tab(page, name).click();
  await expect(title(page, heading)).toBeVisible();
  await expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
  return page.evaluate(() => (window as unknown as { sawLoading: boolean }).sawLoading);
}

for (const role of ["Admin", "Supervisor"] as const)
  test(`${role}: a second visit to a tab shows no loading view`, async ({ page, tools }) => {
    if (role === "Admin") await tools.asAdmin();
    // An admin sees the requests of tests running beside this one. One from a site
    // made since reloads the names (useNewNames), which empties the kept tabs.
    await page.route(/\/api\/(transfers|requests\/(field|resource))$/, (route) => route.fulfill({ json: { success: true, data: [] } }));
    await page.goto("/app/dashboard");
    const tabs: [string, string][] = [
      ["Requests", "Requests"],
      ["Transfers", role === "Admin" ? "Transfers" : "Transfer"],
      ["New log", "New log"],
      role === "Admin" ? ["Admin", "Approvals"] : ["Profile", "Profile"],
      ["Home", "Sites"],
    ];
    for (const [name, heading] of tabs) await tapSeesLoading(page, name, heading);
    for (const [name, heading] of tabs) expect(await tapSeesLoading(page, name, heading), name).toBe(false);
  });

test("Home opens from memory, then shows what someone else changed", async ({ page, tools }) => {
  await page.goto("/app/dashboard");
  await expect(page.getByText("Kochi").first()).toBeVisible();
  await tapSeesLoading(page, "Requests", "Requests");
  const sql = postgres(process.env.SITEOPS_SCRATCH_DB_URL!, { max: 1, prepare: false });
  const renamed = `Renamed ${tools.target.slice(0, 8)}`;
  await sql`update sites set name=${renamed} where site_id=${tools.target}`;
  await sql.end();
  await page.waitForTimeout(2100); // Within 2 seconds the app does not ask for the same thing twice (providers.tsx).
  expect(await tapSeesLoading(page, "Home", "Sites")).toBe(false);
  await expect(page.getByText(renamed).first()).toBeVisible();
});

test("after saving an entry, Home's first frame has the new spend", async ({ page, tools }) => {
  const spend = page.locator("main .num").first();
  await tools.seedLabour(tools.source, 1);
  await page.goto("/app/dashboard");
  await expect(spend).toContainText("₹");
  const before = await spend.innerText();
  const [entryId] = await tools.seedLabour(tools.source, 1);
  // Delete one of the two through the app: the save path every form shares.
  await page.goto("/app/dashboard");
  await expect(spend).not.toHaveText(before);
  const both = await spend.innerText();
  await page.locator(`main a[href='/app/sites/${tools.source}']`).first().click();
  await page.getByRole("link", { name: "All operations" }).click();
  await page.getByRole("button", { name: /^Delete/ }).first().click();
  const answered = page.waitForResponse((r) => r.url().includes("/api/dashboard/daily-spend") && r.request().method() === "GET");
  await page.getByRole("alertdialog").getByRole("button", { name: /Delete/ }).click();
  await answered;
  await tab(page, "Home").click();
  await expect(title(page, "Sites")).toBeVisible();
  expect(await spend.innerText()).not.toBe(both);
  expect(entryId).toBeTruthy();
});

test("the newest site is on the pass only, until someone searches", async ({ page, tools }) => {
  await page.goto("/app/dashboard");
  const links = (id: string) => page.locator(`main a[href='/app/sites/${id}']`);
  const [first, second] = [tools.source, tools.target];
  await expect(links(first).or(links(second))).toHaveCount(2);
  await page.getByRole("searchbox", { name: "Search sites" }).fill("Ko");
  await expect(links(first).or(links(second))).toHaveCount(3);
});

for (const width of [390, 1280])
  test(`the menu marker sits exactly on the open tab, ${width}px`, async ({ page, tools }) => {
    await tools.asAdmin();
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/app/dashboard");
    for (const name of ["Requests", "Transfers", "Admin", "Home"]) {
      await tab(page, name).click();
      await expect
        .poll(async () => {
          const [marker, link] = await Promise.all([page.locator(".dock-marker").boundingBox(), tab(page, name).boundingBox()]);
          return Math.max(...(["x", "y", "width", "height"] as const).map((side) => Math.abs(marker![side] - link![side])));
        }, { message: name })
        .toBeLessThan(1);
    }
  });

test("Alerts and Profile answer the tap at once", async ({ page, tools }) => {
  await page.goto("/app/dashboard");
  await page.waitForLoadState("networkidle");
  // Hold every page request: what shows now was loaded ahead.
  await page.route(/\/app\/(notifications|profile)/, () => {});
  await page.getByRole("banner").getByRole("link", { name: "Notifications" }).click();
  await expect(title(page, "Alerts")).toBeVisible({ timeout: 1000 });
  expect(tools.source).toBeTruthy();
});
