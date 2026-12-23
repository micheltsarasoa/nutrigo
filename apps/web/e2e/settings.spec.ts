import { expect, type Page, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalScroll } from "./helpers.ts";

// Runs on the desktop project, against its API server and SQLite file
// (apps/web/playwright.config.ts).
test.beforeEach(async ({ request }) => {
  const res = await request.put("/api/settings", {
    data: { locale: "fr-FR" },
  });
  expect(res.ok()).toBe(true);
});

const openSettings = async (page: Page) => {
  await page.goto("/targets");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog.getByText("No changes")).toBeVisible();
  return dialog;
};

test("SPEC-008 AC-1: Settings opens with fr-FR and shows 1 240 kcal · 57,40 €", async ({
  page,
}) => {
  const dialog = await openSettings(page);
  const french = dialog.getByRole("radio", { name: /France/ });
  await expect(french).toBeChecked();
  await expect(
    dialog.getByText("1\u202F240 kcal", { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.locator("label").getByText("57,40\u00A0€", { exact: true }),
  ).toBeVisible();
});

test("SPEC-008 AC-2: saving en-IE closes Settings and survives a reload", async ({
  page,
}) => {
  const dialog = await openSettings(page);
  await dialog.getByText("English (Ireland)").click();
  await page.keyboard.press("Control+s");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText(/^Settings saved · en-IE: 1,240 kcal/),
  ).toBeVisible();

  await openSettings(page);
  await expect(dialog.getByRole("radio", { name: /Ireland/ })).toBeChecked();
});

test("SPEC-008 AC-3: Esc and Cancel close Settings without saving", async ({
  page,
}) => {
  const dialog = await openSettings(page);
  await dialog.getByText("English (Ireland)").click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Bring back" }).click();
  await expect(dialog.getByRole("radio", { name: /Ireland/ })).toBeChecked();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await openSettings(page);
  await expect(dialog.getByRole("radio", { name: /France/ })).toBeChecked();
});

test("SPEC-008 AC-11: at 390 px Settings is a full-screen sheet, focus stays inside and returns to the trigger", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const dialog = await openSettings(page);
  const box = await dialog.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(370);
  await expectNoHorizontalScroll(page);

  // The modal makes the page behind it inert: Tab cycles through the dialog and the
  // browser's own UI (reported as <body>), never onto the page.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => {
        const el = document.activeElement;
        return el === document.body || !!el?.closest("dialog[open]");
      }),
    ).toBe(true);
  }

  await expectNoAxeViolations(page);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toBeFocused();
});

test("a source that is off has no tab in Import", async ({ page, request }) => {
  const url = "/api/settings/nutrition-sources";
  try {
    const dialog = await openSettings(page);
    await dialog.getByRole("tab", { name: /^Nutrition sources/ }).click();
    await dialog
      .getByRole("switch", { name: "Search Open Food Facts" })
      .click();
    await expect(dialog.getByText("1 tab", { exact: true })).toBeVisible();
    await expectNoAxeViolations(page);
    await dialog.getByRole("button", { name: "Save settings" }).click();
    await expect(dialog).toBeHidden();

    await page.goto("/ingredients/import");
    const tabs = page.getByRole("group", { name: "Source" });
    await expect(tabs.getByRole("button")).toHaveText(["CIQUAL (ANSES)"]);
  } finally {
    await request.put(url, { data: { ciqual: true, off: true } });
  }
});

test("a draft is not lost with the Back button", async ({ page }) => {
  await page.goto("/groceries");
  await page.getByRole("link", { name: "Settings" }).click();
  const calories = page.getByRole("textbox", { name: "Calories" });
  await calories.fill("1905");
  await page.goBack();
  const question = page.getByRole("dialog", { name: /^Leave with unsaved/ });
  await expect(question.getByText(/heading to Groceries/)).toBeVisible();
  await expectNoAxeViolations(page);
  await question.getByRole("button", { name: "Keep editing" }).click();
  await expect(calories).toHaveValue("1905");
  await page.goBack();
  await question.getByRole("button", { name: "Discard and leave" }).click();
  await expect(page).toHaveURL(/\/groceries/);
});
