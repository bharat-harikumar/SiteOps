import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures/tools";

// Progress from a site's stage checklist, the way the people who use it would.
test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });

test.beforeEach(({ context }) =>
  context.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" })),
);

const ring = (page: Page, name: RegExp) => page.getByRole("img", { name });

async function fillLabour(page: Page, stage: string) {
  await page.getByRole("combobox", { name: "Work type" }).click();
  await page.getByRole("option", { name: "Shuttering" }).first().click();
  await page.getByRole("combobox", { name: "Work stage" }).click();
  await page.getByRole("option", { name: stage }).click();
  await page.getByRole("spinbutton", { name: /^People/ }).fill("3");
  await page.getByLabel("Pay per person (₹)").fill("900");
}

test("an admin settles an existing site: the app has done the ticking, and asks what is still to come", async ({ page, tools }) => {
  const [basement, plaster, paint] = await tools.addStages("Basement", "Plaster", "Paint");
  await tools.logStage(tools.source, basement, 60);
  await tools.logStage(tools.source, plaster, 0);
  await tools.asAdmin();
  await page.goto(`/app/sites/${tools.source}`);
  await expect(ring(page, /^Progress: In progress$/)).toBeVisible();
  await page.getByRole("button", { name: "Choose the stages" }).click();

  const sheet = page.getByRole("dialog", { name: "Choose the stages" });
  const tick = (name: string) => sheet.getByRole("checkbox", { name });
  await expect(tick(`${basement} is finished`)).toBeChecked();
  await expect(tick(`${plaster} is finished`)).not.toBeChecked();
  await expect(tick(paint)).not.toBeChecked();

  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("1 of 2 finished. This site will show 50%.")).toBeVisible();
  await page.getByRole("button", { name: "Yes, add it" }).click();
  await tick(paint).check();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("1 of 3 finished. This site will show 33%.")).toBeVisible();
  await page.getByRole("button", { name: "No, this is everything" }).click();

  await expect(sheet).toHaveCount(0);
  await expect(ring(page, new RegExp(`^33% finished, now at ${plaster}$`))).toBeVisible();
  await expect(page.getByText("1 of 3 stages finished")).toBeVisible();
  await expect(page.getByRole("heading", { name: "How far is this job?" })).toHaveCount(0);

  await page.goto("/app/dashboard");
  await page.getByRole("searchbox", { name: "Search sites" }).fill(tools.toolId.slice(0, 8));
  await expect(page.getByRole("link", { name: /^Kollam.*33%/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Kochi/ })).not.toContainText("%");
});

test("a small job adds its own stage from the sheet", async ({ page, tools }) => {
  await tools.addStages("Tiles");
  const grouting = `Zz grouting ${tools.toolId.slice(0, 8)}`;
  await page.goto(`/app/sites/${tools.source}`);
  await page.getByRole("button", { name: "Choose the stages" }).click();
  const sheet = page.getByRole("dialog", { name: "Choose the stages" });
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Tick at least one stage")).toBeVisible();
  await sheet.getByRole("button", { name: "Add a stage" }).click();
  const add = page.getByRole("dialog", { name: /add/i });
  await add.getByRole("textbox").first().fill(grouting);
  await add.getByRole("button", { name: /^(Create|Add)/ }).last().click();
  await expect(sheet.getByRole("checkbox", { name: grouting }).first()).toBeChecked();
  await sheet.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "No, this is everything" }).click();
  await expect(ring(page, /^0% finished$/)).toBeVisible();
});

test("a job without stages is settled for good, and Later only for now", async ({ page, tools }) => {
  await tools.asAdmin();
  const card = page.getByRole("heading", { name: "How far is this job?" });
  await page.goto(`/app/sites/${tools.source}`);
  await page.getByRole("button", { name: "Later" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Choose the stages" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "This job has no stages" }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(ring(page, /^Progress: In progress$/)).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Choose the stages" })).toHaveCount(0);
});

test("a supervisor finishes a stage while logging, and opens it again from the entry", async ({ page, tools }) => {
  const [basement, plaster] = await tools.addStages("Basement", "Plaster");
  await tools.listStage(tools.source, basement, 30);
  await tools.listStage(tools.source, plaster);
  const { labour } = tools.categories;
  await page.request.post("/api/forms/subcategories", { data: { categoryId: labour, name: "Shuttering" } });
  await page.goto(`/app/logs/new/${labour}?siteId=${tools.source}`);
  await fillLabour(page, plaster);
  const done = page.getByRole("switch", { name: `${plaster} is finished` });
  await expect(done).not.toBeChecked();
  await done.click();

  // Another stage chosen after switching on: the switch follows the stage.
  await page.getByRole("combobox", { name: "Work stage" }).click();
  await page.getByRole("option", { name: basement }).click();
  await expect(page.getByRole("switch", { name: /^Finished / })).toBeChecked();
  await page.getByRole("combobox", { name: "Work stage" }).click();
  await page.getByRole("option", { name: plaster }).click();
  await done.click();
  await done.click();

  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText("Entry saved")).toBeVisible();
  await expect(page.getByText("Mark the site completed?")).toHaveCount(0); // Not a supervisor's to say.
  await page.goto(`/app/sites/${tools.source}`);
  await expect(ring(page, /^100% finished$/)).toBeVisible();

  await page.goto(`/app/sites/${tools.source}/operations/labour/Shuttering`);
  await page.getByRole("link", { name: /^Edit/ }).first().click();
  await page.getByRole("switch", { name: "Finished today" }).click();
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText("Entry saved")).toBeVisible();
  await page.goto(`/app/sites/${tools.source}`);
  await expect(ring(page, /^50% finished/)).toBeVisible();
});

test("the entry is kept when only the stage fails to save, and says so", async ({ page, context, tools }) => {
  const [plaster] = await tools.addStages("Plaster");
  await tools.listStage(tools.source, plaster);
  await page.request.post("/api/forms/subcategories", { data: { categoryId: tools.categories.labour, name: "Shuttering" } });
  await context.route("**/stage-finished", (route) => route.fulfill({ status: 500, json: { success: false, error: { code: "INTERNAL_ERROR", message: "x" } } }));
  await page.goto(`/app/logs/new/${tools.categories.labour}?siteId=${tools.source}`);
  await fillLabour(page, plaster);
  await page.getByRole("switch", { name: `${plaster} is finished` }).click();
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText(`Entry saved, but ${plaster} was not marked finished`)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Shuttering" })).toBeVisible();
});

test("without signal the entry and the finished stage are both kept", async ({ page, context, tools }) => {
  const [plaster] = await tools.addStages("Plaster");
  await tools.listStage(tools.source, plaster);
  await page.request.post("/api/forms/subcategories", { data: { categoryId: tools.categories.labour, name: "Shuttering" } });
  const kept: string[] = [];
  for (const url of ["**/api/entries/labour", "**/stage-finished"])
    await context.route(url, (route) => {
      kept.push(new URL(route.request().url()).pathname.split("/").at(-1)!);
      expect(route.request().headers()["idempotency-key"]).toBeTruthy();
      return route.fulfill({ status: 202, json: { success: true, data: { queued: true } } });
    });
  await page.goto(`/app/logs/new/${tools.categories.labour}?siteId=${tools.source}`);
  await fillLabour(page, plaster);
  await page.getByRole("switch", { name: `${plaster} is finished` }).click();
  await page.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByRole("heading", { name: "Saved on this phone" })).toBeVisible();
  await expect.poll(() => kept).toEqual(["labour", "stage-finished"]);
});

test("the work stages page asks about a quiet stage, and offers to complete the site after the last one", async ({ page, tools }) => {
  const [basement, plaster, parapet] = await tools.addStages("Basement", "Plaster", "Parapet");
  await tools.logStage(tools.source, basement, 21);
  await tools.logStage(tools.source, parapet, 0);
  await tools.listStage(tools.source, basement);
  await tools.listStage(tools.source, plaster);
  await tools.asAdmin();
  await page.goto(`/app/sites/${tools.source}/stages`);
  const list = page.getByRole("list", { name: "Stages of this job" });
  await expect(list.getByText("No entries for 3 weeks. Finished?")).toBeVisible();
  await expect(list.getByText("Not started")).toBeVisible();

  await page.getByRole("button", { name: `Add: ${parapet}` }).click();
  await expect(list.getByText("Working, last today")).toBeVisible();
  await expect(page.getByText("0 of 3 stages finished")).toBeVisible();

  await list.getByRole("button", { name: `Yes, finished: ${basement}` }).click();
  await expect(page.getByText("1 of 3 stages finished")).toBeVisible();
  await list.getByRole("button", { name: `Open again: ${basement}` }).click();
  await expect(page.getByText("0 of 3 stages finished")).toBeVisible();

  for (const [n, name] of [`Yes, finished: ${basement}`, `Mark finished: ${plaster}`].entries()) {
    await list.getByRole("button", { name }).click();
    await expect(page.getByText(`${n + 1} of 3 stages finished`)).toBeVisible();
  }
  await list.getByRole("button", { name: `Mark finished: ${parapet}` }).click();
  await page.getByRole("button", { name: "Mark completed" }).click();
  await expect(page.getByText("Site marked completed")).toBeVisible();
  await page.goto(`/app/sites/${tools.source}`);
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
});

test("taking a finished stage off the list asks first", async ({ page, tools }) => {
  const [basement, plaster] = await tools.addStages("Basement", "Plaster");
  await tools.listStage(tools.source, basement, 5);
  await tools.listStage(tools.source, plaster);
  await page.goto(`/app/sites/${tools.source}/stages`);
  await page.getByRole("button", { name: "Choose stages" }).click();
  const sheet = page.getByRole("dialog", { name: "Choose the stages" });
  await sheet.getByRole("checkbox", { name: basement }).uncheck();
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: `Take ${basement} off the list?` })).toBeVisible();
  await page.getByRole("button", { name: "Take off" }).click();
  await expect(page.getByText("0 of 1 stages finished")).toBeVisible();
});
