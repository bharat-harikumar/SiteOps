import { expect, test } from "./fixtures/tools";

// Whole jobs, done the way a person on site or in the office would.
test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });

test.beforeEach(({ context }) =>
  context.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" })),
);

test("a supervisor asks for cement and an admin approves it", async ({ page, tools }) => {
  const details = `120 bags of cement ${tools.source.slice(0, 6)}`;
  await page.goto("/app/requests/resource");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Choose a site", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("Write at least 10 letters")).toHaveCount(2);

  await page.getByRole("combobox", { name: "Site" }).click();
  await page.getByRole("option", { name: /^Kollam/ }).click();
  await page.getByLabel("Details").fill(details);
  await page.getByLabel("Reason").fill("Slab work starts on Monday");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Request sent")).toBeVisible();
  await expect(page.getByLabel("Details")).toHaveValue("");

  await page.getByRole("button", { name: new RegExp(details) }).click();
  const sheet = page.getByRole("dialog", { name: "Materials request" });
  await expect(sheet.getByText("Slab work starts on Monday")).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toHaveCount(0);

  await tools.asAdmin();
  await page.goto("/app/admin/approvals");
  await page.getByRole("button", { name: /^Resource/ }).click();
  await page.getByRole("button", { name: `Approve ${details}` }).click();
  await expect(page.getByRole("button", { name: `Approve ${details}` })).toHaveCount(0);
  await page.getByRole("button", { name: /^Show decided/ }).click();
  await expect(page.getByRole("article").filter({ hasText: details })).toContainText("Approved");
});

test("a supervisor sends people to another site, and the form says what is missing", async ({ page, tools }) => {
  await page.goto(`/app/transfers/new?fromSite=${tools.source}`);
  await page.getByRole("button", { name: "People" }).click();
  await page.getByRole("button", { name: "Send transfer" }).click();
  await expect(page.getByText("Enter how much to move")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "To" })).toBeFocused();
  await page.getByRole("combobox", { name: "To" }).click();
  await page.getByRole("option", { name: /^Kochi/ }).first().click();
  for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: "One more: People" }).click();
  await expect(page.getByText("3 people")).toBeVisible();
});

test("a refused approval puts the request back and says why", async ({ page, context, tools }) => {
  const details = `Excavator for 2 days ${tools.source.slice(0, 6)}`;
  await page.request.post("/api/requests/resource", {
    data: { siteId: tools.source, type: "Machinery", details, reason: "Digging the footing" },
  });
  await tools.asAdmin();
  await context.route("**/api/requests/resource/*", (route) => route.fulfill({ status: 500, json: { success: false, error: { code: "INTERNAL_ERROR", message: "x" } } }));
  await page.goto("/app/admin/approvals");
  await page.getByRole("button", { name: /^Resource/ }).click();
  const approve = page.getByRole("button", { name: `Approve ${details}` });
  await approve.click();
  await expect(page.locator("[data-sonner-toast]")).toBeVisible();
  await expect(approve).toBeEnabled();
});

test("home finds a site by tab and by name", async ({ page, tools }) => {
  await tools.asAdmin();
  await page.goto("/app/dashboard");
  const list = page.getByRole("region", { name: "All sites" });
  await list.getByRole("button", { name: "Blocked" }).click();
  await expect(list.getByText("No sites here")).toBeVisible();
  await list.getByRole("button", { name: "All", exact: true }).click();
  await list.getByRole("searchbox", { name: "Search sites" }).fill(`kochi ${tools.toolId.slice(0, 8)}`);
  await expect(list.getByRole("link")).toHaveCount(1);
  await list.getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: /^Kochi/ })).toBeVisible();
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sites" })).toBeVisible();
});

test("work stages open, and a failed load can be tried again", async ({ page, context, tools }) => {
  await tools.seedLabour(tools.source, 3);
  let fail = true;
  await context.route("**/api/sites/*/stages/*", (route) => (fail ? route.abort() : route.continue()));
  await page.goto(`/app/sites/${tools.source}/stages`);
  await page.getByRole("button", { name: /^Not tagged/ }).click();
  await expect(page.getByText("The details didn't load.")).toBeVisible({ timeout: 15_000 });
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Brickwork")).toBeVisible();
});

test("an admin edits a site from its page", async ({ page, tools }) => {
  await tools.asAdmin();
  await page.goto(`/app/sites/${tools.source}`);
  await page.getByRole("button", { name: "Edit site" }).click();
  // Progress and phase come from the stages now, so nobody types them.
  await expect(page.getByRole("dialog", { name: "Edit site" }).getByLabel(/Progress|Phase/)).toHaveCount(0);
  await page.getByLabel("Budget (₹)").fill("250000");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("of ₹2,50,000")).toBeVisible();
});

test("a half-typed entry survives a stray tap on the menu, and can be started again", async ({ page, tools }) => {
  await page.goto(`/app/logs/new/${tools.categories.labour}?siteId=${tools.source}`);
  const pay = page.getByLabel("Pay per person (₹)");
  // Nobody is signed in to the fixture, and hearing so clears what was typed.
  await page.waitForLoadState("networkidle");
  await pay.fill("900");
  await page.getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sites" })).toBeVisible();
  await page.goBack();
  await expect(page.getByText("Picked up where you left off")).toBeVisible();
  await expect(pay).toHaveValue("900");

  await page.getByRole("button", { name: "Start again" }).click();
  await expect(pay).toHaveValue("");
  await expect(page.getByText("Picked up where you left off")).toHaveCount(0);
});

test("an entry is edited from its sheet, and Back returns to the list", async ({ page, tools }) => {
  await tools.seedLabour(tools.source, 1);
  await page.goto(`/app/sites/${tools.source}/operations/all`);
  await page.getByRole("button", { name: /^Brickwork/ }).click();
  await page.getByRole("dialog", { name: "Brickwork" }).getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Edit labour" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "All operations" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a wrong link leads home, not to a blank page", async ({ page, tools }) => {
  void tools;
  await page.goto("/app/admin/users"); // Not for a supervisor.
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sites" })).toBeVisible();
});

test("filters are named, follow into a type, and come off one at a time", async ({ page, tools }) => {
  await tools.seedLabour(tools.source, 3);
  await page.goto(`/app/sites/${tools.source}/operations/labour`);
  await page.getByRole("button", { name: /^Filters/ }).click();
  const sheet = page.getByRole("dialog", { name: "Filter entries" });
  await sheet.getByRole("button", { name: "This month" }).click();
  await sheet.getByRole("button", { name: "Lowest spend" }).click();
  await sheet.getByRole("button", { name: "Show entries" }).click();
  await expect(page).toHaveURL(/from=.*sort=lowest_spend/);
  await expect(page.getByRole("button", { name: /^Filters/ })).toContainText("2 on");
  await page.getByRole("button", { name: "Remove filter: Lowest spend" }).click();
  await expect(page).not.toHaveURL(/sort=/);

  await page.getByRole("link", { name: /^Brickwork/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Brickwork" })).toBeVisible();
  await expect(page).toHaveURL(/from=/);
  await expect(page.getByText("Total spent, filtered")).toBeVisible();

  await page.getByRole("button", { name: /^Filters/ }).click();
  await sheet.getByRole("button", { name: "Clear all" }).click();
  await expect(page).not.toHaveURL(/from=/);
  await expect(page.getByText("Total spent", { exact: true })).toBeVisible();

  await page.goto(`/app/sites/${tools.source}/operations/all`);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await sheet.getByRole("button", { name: "Material" }).click();
  await sheet.getByRole("button", { name: "Show entries" }).click();
  await expect(page).toHaveURL(/types=material/);
  await expect(page.getByText("Nothing here")).toBeVisible();
});

test("the site stays in sight while an entry is filled in", async ({ page, tools }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(`/app/logs/new/${tools.categories.labour}?siteId=${tools.source}`);
  await page.getByRole("button", { name: "Save entry" }).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 2000);
  await expect(page.getByText("Reporting from")).toBeInViewport();
});
