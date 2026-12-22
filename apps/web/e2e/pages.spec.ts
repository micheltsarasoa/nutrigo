import { expect, type Page, test } from "@playwright/test";
import { DEMO } from "../playwright.config.ts";

// Screenshot baselines of the finished pages, on the demo data, in both themes.
// These views only read: a save would change the next screenshot.
const VIEWS: Record<string, (page: Page) => Promise<void>> = {
  today: async (page) => {
    await page.goto(DEMO);
    await expect(
      page.getByRole("button", { name: "More actions for Dinner" }),
    ).toBeVisible();
  },
  "today-add": async (page) => {
    await VIEWS.today!(page);
    await page.keyboard.press("n");
    await page
      .getByRole("option", { name: /Skyr nature/ })
      .first()
      .click();
  },
  "today-palette": async (page) => {
    await VIEWS.today!(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill("skyr 150 breakfast");
    await expect(
      page.getByRole("option", { name: /Add Skyr nature 150 g/ }),
    ).toBeVisible();
  },
  "today-menu": async (page) => {
    await VIEWS.today!(page);
    await page.getByRole("button", { name: "More actions for Lunch" }).click();
    await expect(
      page.getByRole("menuitem", { name: "Clear lunch" }),
    ).toBeVisible();
  },
};

for (const colorScheme of ["light", "dark"] as const) {
  for (const [name, open] of Object.entries(VIEWS)) {
    test(`visual: ${name} in the ${colorScheme} theme`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 1100 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.clock.setFixedTime(new Date("2026-10-23T16:10:00"));
      await open(page);
      await expect(page).toHaveScreenshot(`${name}-${colorScheme}.png`);
    });
  }
}
