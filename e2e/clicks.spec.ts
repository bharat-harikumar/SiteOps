import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures/tools";

// Clicks everything there is to click on each rebuilt screen, phone and desktop.
// A control must do something, a link must lead to a real page, and nothing may
// break. Jobs that change data are walked through in flows.spec.ts instead.
test.use({ serviceWorkers: "block" });

type Ids = { source: string; toolId: string; entryId: string; categories: Record<string, string> };
type Screen = { name: string; role: "Admin" | "Supervisor"; path: (ids: Ids) => string };

const SCREENS: Screen[] = [
  { name: "home", role: "Admin", path: () => "/app/dashboard" },
  { name: "home", role: "Supervisor", path: () => "/app/dashboard" },
  { name: "new site", role: "Admin", path: () => "/app/sites/new" },
  { name: "site", role: "Admin", path: ({ source }) => `/app/sites/${source}` },
  { name: "site", role: "Supervisor", path: ({ source }) => `/app/sites/${source}` },
  { name: "work stages", role: "Supervisor", path: ({ source }) => `/app/sites/${source}/stages` },
  { name: "choose a site", role: "Admin", path: () => "/app/logs/new" },
  { name: "choose a type", role: "Admin", path: ({ source }) => `/app/logs/new?siteId=${source}` },
  { name: "transfer", role: "Supervisor", path: ({ source }) => `/app/transfers/new?fromSite=${source}` },
  { name: "transfers", role: "Admin", path: () => "/app/transfers/new" },
  { name: "requests", role: "Supervisor", path: () => "/app/requests/resource" },
  { name: "field requests", role: "Admin", path: () => "/app/requests/field" },
  { name: "approvals", role: "Admin", path: () => "/app/admin/approvals" },
  ...(["labour", "material", "machinery", "expense", "incident"] as const).map((type): Screen => ({
    name: `new ${type} entry`,
    role: "Supervisor",
    path: ({ source, categories }) => `/app/logs/new/${categories[type]}?siteId=${source}`,
  })),
  { name: "edit entry", role: "Admin", path: ({ entryId }) => `/app/logs/${entryId}?type=labour` },
  { name: "labour entries", role: "Supervisor", path: ({ source }) => `/app/sites/${source}/operations/labour` },
  { name: "labour by work", role: "Supervisor", path: ({ source }) => `/app/sites/${source}/operations/labour?view=types` },
  { name: "one work type", role: "Supervisor", path: ({ source }) => `/app/sites/${source}/operations/labour/Brickwork` },
  { name: "all entries", role: "Supervisor", path: ({ source }) => `/app/sites/${source}/operations/all` },
  { name: "site tools", role: "Supervisor", path: ({ source }) => `/app/sites/${source}/tools` },
  { name: "company tools", role: "Admin", path: () => "/app/tools" },
  { name: "users", role: "Admin", path: () => "/app/admin/users" },
  { name: "catalog", role: "Admin", path: () => "/app/admin/catalog" },
  { name: "catalog units", role: "Admin", path: () => "/app/admin/catalog?tab=units" },
  { name: "catalog tools", role: "Admin", path: () => "/app/admin/catalog?tab=tools" },
  { name: "expenses", role: "Admin", path: () => "/app/admin/expenses" },
  { name: "analytics", role: "Admin", path: () => "/app/admin/analytics" },
  { name: "live feed", role: "Admin", path: () => "/app/admin/live-feed" },
  { name: "data", role: "Admin", path: () => "/app/admin/data" },
  { name: "alerts", role: "Supervisor", path: () => "/app/notifications" },
  { name: "profile", role: "Admin", path: () => "/app/profile" },
  { name: "profile", role: "Supervisor", path: () => "/app/profile" },
];

const CONTROLS = "a[href], button, [role=button], [role=combobox], [role=switch], input[type=range]";
// Changes data other tests may be using; flows.spec.ts covers each.
const CHANGES_DATA = /^(Approve|Decline|Merge|Withdraw|Restore|Sign out|Mark|Download|Export)\b/;

/** Everything a person could see change. */
const look = (page: Page) =>
  page.evaluate(() =>
    [
      location.href,
      document.body.innerText,
      document.activeElement?.id,
      [...document.querySelectorAll("[aria-pressed],[aria-expanded],[aria-checked],[aria-invalid]")].map((el) =>
        ["pressed", "expanded", "checked", "invalid"].map((state) => el.getAttribute(`aria-${state}`)).join(),
      ),
      [...document.querySelectorAll("input,textarea")].map((el) => (el as HTMLInputElement).value),
    ].join("|"),
  );

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Ready means React has taken over the last control, not just drawn it.
  await page.waitForFunction((controls) => {
    const last = [...document.querySelectorAll(controls)].at(-1);
    return last && Object.keys(last).some((key) => key.startsWith("__reactProps"));
  }, CONTROLS);
}

for (const screen of SCREENS)
  for (const width of [390, 1280])
    test(`${screen.name}, ${screen.role}, ${width}px: every control works`, async ({ page, context, tools }) => {
      await context.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
      const [entryId] = await tools.seedLabour(tools.source, 6);
      if (screen.role === "Admin") await tools.asAdmin();
      await page.setViewportSize({ width, height: 900 });
      const errors: string[] = [];
      // Blocking the service worker makes register() resolve to nothing.
      page.on("pageerror", (error) => /reading 'waiting'/.test(String(error)) || errors.push(String(error)));
      const path = screen.path({ ...tools, entryId });
      await open(page, path);
      await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {}); // Late cards bring controls.

      const controls = await page.locator(CONTROLS).evaluateAll((all, isHome) =>
        all.map((el, index) => ({
          index,
          name: (el.getAttribute("aria-label") ?? (el as HTMLElement).innerText ?? "").trim().split("\n")[0],
          href: el.getAttribute("href"),
          skip:
            !el.checkVisibility({ visibilityProperty: true }) ||
            (el as HTMLButtonElement).disabled ||
            // Already on, or already here: a second tap changes nothing.
            (el.getAttribute("aria-pressed") === "true" && !!el.closest("[role=group]")) ||
            el.getAttribute("aria-current") === "page" ||
            // The header is the same everywhere; Home tests it.
            (!isHome && !!el.closest(".app-header")),
        })), screen.name === "home",
      );
      // Other tests' tools show in the shared lists too, until those tests end.
      const foreign = (name: string) => /\bBarrel [0-9a-f]{8}\b/.test(name) && !name.includes(tools.toolName);
      const usable = controls.filter((control) => !control.skip && !CHANGES_DATA.test(control.name) && !foreign(control.name));
      expect(usable.length).toBeGreaterThan(0);
      for (const control of usable) expect(control.name, `control ${control.index} has a name`).not.toBe("");

      const hrefs = [...new Set(usable.flatMap((control) => control.href ?? []))];
      const pages = await Promise.all(hrefs.map(async (href) => [href, (await page.request.get(href)).status()] as const));
      expect(pages.filter(([, status]) => status !== 200)).toEqual([]);

      const dead: string[] = [];
      for (const control of usable.filter(({ href }) => !href)) {
        // Tools of other tests come and go in the shared lists, so there a control is found again by its name.
        const target = control.name.includes(tools.toolName)
          ? page.locator(CONTROLS).and(page.getByRole("button", { name: control.name, exact: true })).first()
          : page.locator(CONTROLS).nth(control.index);
        const before = await look(page);
        if ((await target.getAttribute("type")) === "range") await target.press("ArrowRight");
        else await target.click();
        await expect
          .poll(() => look(page), { timeout: 2500, intervals: [50, 100, 250] })
          .not.toBe(before)
          .catch(() => dead.push(control.name));
        await expect(page.getByRole("heading", { name: "Page not found" })).toHaveCount(0);
        await open(page, path);
      }
      expect(dead, "controls that did nothing").toEqual([]);
      expect(errors).toEqual([]);
    });
