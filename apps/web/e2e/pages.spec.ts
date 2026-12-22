import { expect, type Page, test } from "@playwright/test";
import { DEMO } from "../playwright.config.ts";
import { expectNoAxeViolations } from "./helpers.ts";

// Screenshot baselines and axe on the finished pages, with the demo data, in both themes.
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
  plan: async (page) => {
    await page.goto(`${DEMO}/plan/2026-W43`);
    await expect(
      page.getByRole("button", { name: "Fill 3 gaps" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Salade niçoise, .*Edit$/ }).first(),
    ).toBeVisible();
  },
  "plan-compact": async (page) => {
    await VIEWS.plan!(page);
    await page.getByRole("button", { name: "Close recipe drawer" }).click();
    await page.getByRole("button", { name: "Compact" }).click();
    await page
      .getByRole("heading", { name: "Week board" })
      .evaluate((heading) => heading.scrollIntoView());
    await page.mouse.move(0, 0); // or the day under it lights up
  },
  "plan-add": async (page) => {
    await VIEWS.plan!(page);
    await page.keyboard.press("n");
    await page
      .getByRole("option", { name: /Dahl de lentilles/ })
      .first()
      .click();
  },
  "plan-menu": async (page) => {
    await VIEWS.plan!(page);
    await page
      .getByRole("button", { name: /^Actions for Bol skyr/ })
      .first()
      .press("Enter");
    await expect(
      page.getByRole("menuitem", { name: "Cook once, eat twice" }),
    ).toBeVisible();
  },
  "plan-suggestions": async (page) => {
    await VIEWS.plan!(page);
    await page.getByRole("button", { name: "Fill 3 gaps" }).click();
    await page.mouse.move(0, 0);
  },
  "plan-copy": async (page) => {
    await VIEWS.plan!(page);
    await page.getByRole("button", { name: "Copy week" }).click();
    await page.getByRole("menuitem", { name: /Copy last week/ }).click();
  },
  "plan-groceries": async (page) => {
    await VIEWS.plan!(page);
    await page.getByRole("button", { name: "Build grocery list" }).click();
    await expect(page.getByRole("dialog")).toContainText("€");
  },
  "plan-palette": async (page) => {
    await VIEWS.plan!(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill("dahl");
    await expect(
      page.getByRole("option", { name: /Dahl/ }).first(),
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
      await expectNoAxeViolations(page);
    });
  }
}
