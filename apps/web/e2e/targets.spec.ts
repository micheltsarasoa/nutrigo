import { expect, type Page, test } from "@playwright/test";

// The main actions of Targets & settings, against the real API: each one is read again
// after a reload. The Settings window has its own file, settings.spec.ts.
const SAVED = { kcal: 2200, carbs: 240, protein: 160, fat: 75 };

test.beforeEach(async ({ page, request }) => {
  const put = (data: object) => request.put("/api/targets", { data });
  await put({ kcal: 2000, carbs: 220, protein: 120, fat: 70, note: "Older" });
  expect((await put({ ...SAVED, note: "Newer" })).ok()).toBe(true);
  await page.goto("/targets");
  await expect(calories(page)).toHaveValue("2200");
  await expect(history(page).first()).toContainText("Newer");
});

const calories = (page: Page) =>
  page.getByRole("textbox", { name: "Calories" });
const history = (page: Page) =>
  page.getByRole("region", { name: "Target history" }).getByRole("listitem");
const undo = (page: Page) =>
  page.getByRole("button", { name: "Undo" }).last().click();

test("saves the targets from the keyboard, and Undo brings the old ones back", async ({
  page,
}) => {
  await page.keyboard.press("t");
  await page.keyboard.press("Shift+ArrowUp");
  await expect(calories(page)).toHaveValue("2300");
  await page.keyboard.press("Control+s");
  await expect(history(page).first()).toContainText("Edited on this page");
  await page.reload();
  await expect(calories(page)).toHaveValue("2300");

  await calories(page).fill("2400");
  await page.keyboard.press("Control+s");
  await undo(page);
  await expect(history(page).first()).toContainText("Restored from");
  await page.reload();
  await expect(calories(page)).toHaveValue("2300");
});

test("previews a preset, applies it, and saves it with its name", async ({
  page,
}) => {
  await page.keyboard.press("2");
  await expect(calories(page)).toHaveValue("1850");
  await page.keyboard.press("Escape");
  await expect(calories(page)).toHaveValue("2200");
  await page.keyboard.press("2");
  await page.getByRole("button", { name: "Apply to the draft" }).click();
  await page.keyboard.press("Control+s");
  await expect(history(page).first()).toContainText("From the Lean cut preset");
  await page.reload();
  await expect(calories(page)).toHaveValue("1850");
});

test("restores a version from the history", async ({ page }) => {
  await history(page)
    .nth(1)
    .getByRole("button", { name: /^Restore/ })
    .click();
  await expect(calories(page)).toHaveValue("2000");
  await page.reload();
  await expect(calories(page)).toHaveValue("2000");
  await expect(history(page).first()).toContainText("Restored from");
});

test("clears the targets: Today has no ring, and Undo brings them back", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Clear targets" }).click();
  await expect(history(page).first()).toContainText("Current: none");
  await page.reload();
  await expect(page.getByText("No daily targets set")).toBeVisible();
  await page.getByRole("button", { name: "Restore the last targets" }).click();
  await expect(calories(page)).toHaveValue("2200");

  await page.getByRole("button", { name: "Clear targets" }).click();
  await expect(calories(page)).toHaveValue("");
  await undo(page);
  await expect(calories(page)).toHaveValue("2200");
});

test("deletes an old version, and Undo puts it back in its place", async ({
  page,
}) => {
  const count = await history(page).count();
  await history(page)
    .nth(1)
    .getByRole("button", { name: /^More for/ })
    .press("Enter");
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(history(page)).toHaveCount(count - 1);
  await undo(page);
  await expect(history(page)).toHaveCount(count);
  await expect(history(page).nth(1)).toContainText("Older");
});
