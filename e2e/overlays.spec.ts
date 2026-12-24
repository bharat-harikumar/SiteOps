import { test, expect } from "./fixtures/tools";

// The shared sheet, driven as a person would. The archive confirm is a danger
// confirm on an ordinary page, so it exercises both the sheet and the dialog.
test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });

test.describe("confirm dialog", () => {
  test.beforeEach(async ({ page, tools }) => {
    await tools.asAdmin();
    await page.goto(`/app/sites/${tools.source}`);
  });

  const opener = { name: "Archive site" };

  test("lands on Cancel, holds focus and gives it back", async ({ page }) => {
    await page.getByRole("button", opener).click();
    const dialog = page.getByRole("alertdialog", { name: "Archive site?" });
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    for (let i = 0; i < 5; i += 1) await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", opener)).toBeFocused();
  });

  test("the back gesture answers no and stays on the page", async ({ page, tools }) => {
    await page.getByRole("button", opener).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/app/sites/${tools.source}$`));
    await expect(page.getByRole("heading", { name: /^Kollam/ })).toBeVisible();
  });

  test("a tap outside answers no, and the page can scroll again", async ({ page }) => {
    await page.getByRole("button", opener).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.mouse.click(195, 30);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  });

  test("closes at once with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", opener).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0, { timeout: 1000 });
  });
});

test.describe("calendar and dropdown on a phone", () => {
  test.beforeEach(async ({ page, tools }) => {
    await page.goto(`/app/logs/new/${tools.categories.labour}?siteId=${tools.source}`);
  });

  test("calendar days are 44px, and choosing one fills the field", async ({ page }) => {
    const field = page.getByRole("button", { name: /^Date/ }).first();
    await field.click();
    const calendar = page.getByRole("dialog", { name: "Choose date" });
    for (const name of ["Previous month", "Next month"]) {
      const box = await calendar.getByRole("button", { name }).boundingBox();
      expect(Math.min(box!.width, box!.height), name).toBeGreaterThanOrEqual(44);
    }
    await calendar.getByRole("button", { name: "Previous month" }).click();
    const day = calendar.getByRole("button", { name: /^15 / });
    expect((await day.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await day.click();
    await expect(calendar).toHaveCount(0);
    await expect(field).toContainText(/^15 /);
  });

  test("back closes the calendar and keeps the form", async ({ page }) => {
    await page.getByRole("button", { name: /^Date/ }).first().click();
    await expect(page.getByRole("dialog", { name: "Choose date" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog", { name: "Choose date" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Log Labour" })).toBeVisible();
  });
});

test("editing a site shows the change at once, and reopening starts from the saved values", async ({ page, tools }) => {
  await tools.asAdmin();
  await page.goto(`/app/sites/${tools.source}`);
  await page.getByRole("button", { name: "Edit site" }).click();
  const sheet = page.getByRole("dialog", { name: "Edit site" });
  // A dropdown inside a sheet: choosing an option must not close the sheet.
  await sheet.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Blocked" }).click();
  await page.waitForTimeout(300);
  await expect(sheet.getByRole("combobox", { name: "Status" })).toContainText("Blocked");
  await sheet.getByLabel("Current work stage").fill("Roof slab");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("img", { name: /now at Roof slab/ })).toBeVisible();
  await expect(page.getByText("Blocked")).toBeVisible();

  await page.getByRole("button", { name: "Edit site" }).click();
  await sheet.getByLabel("Current work stage").fill("Not saved");
  await sheet.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Edit site" }).click();
  await expect(sheet.getByLabel("Current work stage")).toHaveValue("Roof slab");
});
