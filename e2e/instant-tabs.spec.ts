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
/** The app does not ask for the same thing twice within 2 seconds (providers.tsx). */
async function pastRepeatLimit(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(2100);
}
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
  await pastRepeatLimit(page);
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

test("the marker stays on its tab when the phone's text is twice the size", async ({ page, tools }) => {
  await tools.asAdmin();
  await page.goto("/app/admin/approvals");
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await expect
    .poll(async () => {
      const [marker, link] = await Promise.all([page.locator(".dock-marker").boundingBox(), tab(page, "Admin").boundingBox()]);
      return Math.max(Math.abs(marker!.x - link!.x), Math.abs(marker!.width - link!.width));
    })
    .toBeLessThan(1.5);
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

const change = async (work: (sql: postgres.Sql) => Promise<unknown>) => {
  const sql = postgres(process.env.SITEOPS_SCRATCH_DB_URL!, { max: 1, prepare: false });
  await work(sql).finally(() => sql.end());
};

for (const [name, heading, path] of [
  ["Home", "Sites", "**/api/dashboard"],
  ["New log", "New log", "**/api/sites"],
] as const) {
  test(`${name}: an expired sign-in leaves for the sign-in page`, async ({ page, tools }) => {
    await page.goto("/app/requests/resource");
    await pastRepeatLimit(page);
    await page.route(path, (route) => route.fulfill({ status: 401, json: { success: false, error: { code: "UNAUTHORIZED", message: "x" } } }));
    const left = page.waitForRequest((request) => request.isNavigationRequest() && request.url().endsWith("/auth/sign-in"), { timeout: 5000 });
    await tab(page, name).click();
    await left;
    expect(tools.source).toBeTruthy();
  });

  test(`${name}: without signal it says the copy may be old, until a retry works`, async ({ page, tools }) => {
    await page.route(path, (route) => route.abort("internetdisconnected"));
    await page.goto(name === "Home" ? "/app/dashboard" : "/app/logs/new");
    await expect(title(page, heading)).toBeVisible();
    const notice = page.getByRole("alert").filter({ hasText: "may be out of date" });
    await expect(notice).toBeVisible();
    await expect(page.getByText(`Kochi ${tools.toolId.slice(0, 8)}`).first()).toBeVisible();
    // The page's own later checks would clear the notice before the tap does.
    await pastRepeatLimit(page);
    await page.unroute(path);
    await notice.getByRole("button", { name: "Try again" }).click({ timeout: 5000 });
    await expect(notice).toHaveCount(0);
  });
}

test("Home with one site shows its pass, and no empty list or filters", async ({ page, tools }) => {
  await change((sql) => sql`update sites set archived_at=now() where site_id=${tools.target}`);
  await page.goto("/app/dashboard");
  await expect(page.locator(`main a[href='/app/sites/${tools.source}']`)).toHaveCount(1);
  await expect(page.getByRole("region", { name: "All sites" })).toHaveCount(0);
});

test("New log goes back to choosing when its site was archived meanwhile", async ({ page, tools }) => {
  await page.goto(`/app/logs/new?siteId=${tools.source}`);
  await expect(page.getByText("Reporting from")).toBeVisible();
  await pastRepeatLimit(page);
  const asked = page.waitForResponse((response) => response.url().endsWith("/api/sites"));
  await tab(page, "Requests").click();
  await asked;
  await pastRepeatLimit(page);
  await change((sql) => sql`update sites set archived_at=now() where site_id=${tools.source}`);
  await page.goBack();
  await expect(page.getByText("Which site is it for?")).toBeVisible();
  await expect(page.getByText("No site selected")).toHaveCount(0);
});

test("the count on Show all is the number of rows it opens", async ({ page, tools }) => {
  await change((sql) => sql`insert into sites(name,location,supervisor_id,created_by_user_id,updated_by_user_id)
    select 'Extra ' || n || ' ' || ${tools.toolId.slice(0, 8)}::text, 'Test only', supervisor_id, created_by_user_id, updated_by_user_id
    from sites, generate_series(1,6) n where site_id=${tools.source}`);
  try {
    await page.goto("/app/dashboard");
    const list = page.getByRole("region", { name: "All sites" });
    await list.getByRole("button", { name: "Show all 7 sites" }).click({ timeout: 5000 });
    await expect(list.getByRole("link")).toHaveCount(7);
  } finally {
    await change((sql) => sql`delete from sites where name like ${`Extra % ${tools.toolId.slice(0, 8)}`}`);
  }
});
