import { expect, test } from "@playwright/test";
import { PREVIEW } from "../playwright.config.ts";
import { expectNoAxeViolations, expectNoHorizontalScroll } from "./helpers.ts";

test.use({ baseURL: PREVIEW });

test("SPEC-001 AC-3 + AC-9: the preview build serves the playground index, fitting the screen, with no axe violations", async ({
  page,
}) => {
  await page.goto("/playground");
  await expect(
    page.getByRole("heading", { level: 1, name: "Playground" }),
  ).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

test("SPEC-001 AC-9: every component page fits the screen with no axe violations", async ({
  page,
}) => {
  await page.goto("/playground");
  // The playground is a lazy chunk: wait for it to render before reading the links.
  await expect(
    page.getByRole("heading", { level: 1, name: "Playground" }),
  ).toBeVisible();
  const pages = await page
    .locator("main li a")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
  expect(pages.length).toBeGreaterThan(0);
  // One test walks every page (about 0.6 s each), so the budget grows with the page count.
  test.setTimeout(30_000 + pages.length * 3_000);

  for (const href of pages) {
    await page.goto(href);
    await expect(
      page.getByRole("link", { name: "All components" }),
    ).toBeVisible();
    await expectNoHorizontalScroll(page);
    // A state gallery repeats the same titled card on purpose.
    await expectNoAxeViolations(page, ["landmark-unique"]);
  }
});

// Playground pages with a committed visual baseline (Linux renders). Add a page here,
// then write its baseline locally with CI=1 --update-snapshots=missing (ADR-0015, docs/testing/strategy.md).
const APPROVED = [
  "atom/stepper",
  "molecule/menulistitem",
  "atom/field",
  "atom/icon",
  "atom/navlink",
  "atom/select",
  "atom/logo",
  "organism/recipelist",
  "molecule/settingrow",
  "atom/iconbutton",
  "atom/progressbar",
  "organism/recipedetail",
  "atom/button",
  "molecule/ingredientrow",
  "organism/recipeeditor",
  "organism/settingsdialog",
  "atom/segmented",
  "molecule/photoorplaceholder",
  "atom/starrating",
  "atom/pill",
  "molecule/metarow",
  "atom/selectpill",
  "molecule/recipestep",
  "atom/iconbadge",
  "molecule/toolitem",
  "atom/mealcheck",
  "organism/columnchart",
  "molecule/noteitem",
  "atom/searchfield",
  "atom/card",
  "molecule/macrotile",
  "atom/filtertabs",
  "molecule/nutritionrow",
  "organism/ingredienteditor",
  "organism/appshell",
  "organism/ingredientlist",
  "molecule/weeknav",
  "molecule/dayhead",
  "molecule/mealminicard",
  "molecule/mealaddslot",
  "organism/mealplangrid",
  "organism/recipepicker",
  "organism/mealactionsmenu",
  "organism/ring",
  "organism/targetsform",
  "molecule/macrobar",
  "molecule/mealitem",
  "molecule/servingsprompt",
  "organism/caloriescard",
  "molecule/actionlist",
  "organism/searchpicker",
  "organism/grocerypreview",
  "organism/nutritionplot",
  "molecule/pageheader",
  "organism/featurepanel",
];

for (const slug of APPROVED) {
  test(`visual: /playground/${slug} matches its approved baseline`, async ({
    page,
  }) => {
    await page.goto(`/playground/${slug}`);
    await expect(
      page.getByRole("link", { name: "All components" }),
    ).toBeVisible();
    await expect(page).toHaveScreenshot(`${slug.replace("/", "-")}.png`, {
      fullPage: true,
    });
  });
}
