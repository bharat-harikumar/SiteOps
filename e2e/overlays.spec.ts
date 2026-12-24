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
