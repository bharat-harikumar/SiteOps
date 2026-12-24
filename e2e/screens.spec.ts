import type { ConsoleMessage, Page } from "@playwright/test";
import { test, expect } from "./fixtures/tools";

// Every screen, as each role that can open it, on a phone and a large screen.
// Two checks each: the page is sound (heading, no sideways scroll, no console
// error), and everything tappable is at least 44px tall.
test.describe.configure({ mode: "parallel" });
// The worker has its own suite (pwa-resilience); here it would only add caching.
test.use({ serviceWorkers: "block" });

const WIDTHS = [390, 1440];

type Ids = { source: string; categories: Record<string, string>; entryId: string };
type Screen = { name: string; path: (ids: Ids) => string; heading: RegExp; only?: "Admin" | "Supervisor" };

const site = (rest = "") => (ids: Ids) => `/app/sites/${ids.source}${rest}`;
const ENTRY_TYPES = ["labour", "material", "machinery", "expense", "incident"];

const SCREENS: Screen[] = [
  { name: "home", path: () => "/app/dashboard", heading: /^Sites$/ },
  { name: "new site", path: () => "/app/sites/new", heading: /^Create Site$/, only: "Admin" },
  { name: "site", path: site(), heading: /^Kollam/ },
  { name: "work stages", path: site("/stages"), heading: /stage/i },
  { name: "site tools", path: site("/tools"), heading: /^Tools$/ },
  ...["all", ...ENTRY_TYPES].map((type) => ({
    name: `operations: ${type}`,
    path: site(`/operations/${type}`),
    heading: /./,
  })),
  { name: "work type", path: site("/operations/labour/Brickwork"), heading: /Brickwork/ },
  { name: "choose a type", path: ({ source }) => `/app/logs/new?siteId=${source}`, heading: /./ },
  ...ENTRY_TYPES.map((type) => ({
    name: `new ${type} entry`,
    path: ({ source, categories }: Ids) => `/app/logs/new/${categories[type]}?siteId=${source}`,
    heading: /^Log /,
  })),
  { name: "edit entry", path: ({ entryId }) => `/app/logs/${entryId}?type=labour`, heading: /^Edit Labour$/ },
  { name: "new transfer", path: () => "/app/transfers/new", heading: /./ },
  { name: "resource requests", path: () => "/app/requests/resource", heading: /^Resource Requests$/ },
  { name: "field requests", path: () => "/app/requests/field", heading: /^Field Requests$/, only: "Admin" },
  { name: "alerts", path: () => "/app/notifications", heading: /^Alerts$/ },
  { name: "profile", path: () => "/app/profile", heading: /./ },
  { name: "company tools", path: () => "/app/tools", heading: /^Company Tools$/, only: "Admin" },
  { name: "approvals", path: () => "/app/admin/approvals", heading: /^Review Queues$/, only: "Admin" },
  { name: "users", path: () => "/app/admin/users", heading: /user/i, only: "Admin" },
  { name: "catalog", path: () => "/app/admin/catalog", heading: /^Catalog Management$/, only: "Admin" },
  { name: "expenses", path: () => "/app/admin/expenses", heading: /^Site spend browser$/, only: "Admin" },
  { name: "analytics", path: () => "/app/admin/analytics", heading: /^Admin analytics$/, only: "Admin" },
  { name: "live feed", path: () => "/app/admin/live-feed", heading: /^Live Feed$/, only: "Admin" },
  { name: "data", path: () => "/app/admin/data", heading: /^Data & Backups$/, only: "Admin" },
];

// Known faults outside the redesign's reach.
const UNSOUND: Record<string, string> = {
  analytics: "getAdminAnalytics passes a Date the database driver rejects; needs a backend fix",
};
// Screens already rebuilt. Every screen had controls under 44px before the
// redesign, so the tap check starts with an entry here.
const REBUILT = new Set<string>(["home", "site", "new site", "work stages", "choose a type", "new transfer", "resource requests", "field requests", "approvals"]);

// Vercel serves this script itself; it does not exist here.
test.beforeEach(({ context }) =>
  context.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" })),
);

// Caused by the test setup, not the app: the fixture has no realtime socket,
// and Playwright's worker block makes register() resolve to nothing.
const SETUP_NOISE = [/ws:\/\/127\.0\.0\.1:55440/, /reading 'waiting'/];

function collectErrors(page: Page) {
  const errors: string[] = [];
  const add = (text: string) => {
    if (!SETUP_NOISE.some((noise) => noise.test(text))) errors.push(text);
  };
  page.on("console", (message: ConsoleMessage) => {
    if (message.type() === "error") add(`${message.text()} ${message.location().url}`);
  });
  page.on("pageerror", (error) => add(String(error)));
  return errors;
}

/** Opens the path and expects its heading; the page must not scroll sideways. */
export async function checkScreen(page: Page, path: string, heading: RegExp) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
  // Late data can still widen the page. The live feed never goes quiet, so cap it.
  await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
  const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(content, `${path} scrolls sideways at ${screen}px`).toBeLessThanOrEqual(screen);
}

/** Visible controls under 44px tall, except links inside a sentence. */
async function smallTargets(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [role=button], [role=combobox]")]
      .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .filter((el) => !el.closest("nextjs-portal, [aria-hidden=true]"))
      .filter((el) => !(el.tagName === "A" && getComputedStyle(el).display === "inline"))
      .map((el) => {
        // A checkbox or file input is tapped through its label.
        const target = el.closest("label") ?? el;
        return { height: target.getBoundingClientRect().height, width: target.getBoundingClientRect().width, el };
      })
      .filter(({ height, width }) => width > 1 && height > 1 && height < 43.5)
      .map(({ height, el }) => `${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(height)}px`),
  );
}

for (const role of ["Supervisor", "Admin"] as const) {
  test.describe(role, () => {
    for (const screen of SCREENS.filter(({ only }) => !only || only === role)) {
      const open = async (tools: Parameters<Parameters<typeof test>[2]>[0]["tools"]) => {
        const [entryId] = await tools.seedLabour(tools.source, 3);
        if (role === "Admin") await tools.asAdmin();
        return screen.path({ source: tools.source, categories: tools.categories, entryId });
      };

      test(`${screen.name}: sound`, async ({ page, tools }) => {
        test.fixme(screen.name in UNSOUND, UNSOUND[screen.name]);
        const errors = collectErrors(page);
        const path = await open(tools);
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 });
          await checkScreen(page, path, screen.heading);
        }
        expect(errors).toEqual([]);
      });

      test(`${screen.name}: tap targets`, async ({ page, tools }) => {
        test.fixme(!REBUILT.has(screen.name) || screen.name in UNSOUND, "Not rebuilt yet");
        const path = await open(tools);
        await page.setViewportSize({ width: 390, height: 900 });
        await checkScreen(page, path, screen.heading);
        expect(await smallTargets(page)).toEqual([]);
      });
    }
  });
}

for (const [path, heading] of [["/auth/sign-in", /^SiteOps$/], ["/~offline", /reach SiteOps/]] as const) {
  test(`${path}: sound, signed out`, async ({ page }) => {
    const errors = collectErrors(page);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await checkScreen(page, path, heading);
    }
    expect(errors).toEqual([]);
  });
}

test("supervisors cannot open company tools or any admin page", async ({ page, tools }) => {
  expect(tools.source).toBeTruthy();
  for (const { path } of SCREENS.filter(({ only }) => only === "Admin")) {
    const url = path({ source: tools.source, categories: tools.categories, entryId: "" });
    if (url === "/app/sites/new") continue; // redirects instead
    await page.goto(url);
    await expect(page.getByText("This page could not be found."), url).toBeVisible();
  }
});

test("long names and large amounts fit a 320px phone", async ({ page, tools }) => {
  await tools.updateSite(tools.source, { name: "Kollam".padEnd(60, "x"), budget: 123456789 });
  await tools.seedLabour(tools.source, 200);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ["/app/dashboard", `/app/sites/${tools.source}`, `/app/sites/${tools.source}/operations/labour`])
    await checkScreen(page, path, /./);
});
