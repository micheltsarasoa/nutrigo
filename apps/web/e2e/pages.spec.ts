import { expect, type Page, test } from "@playwright/test";
import { DEMO } from "../playwright.config.ts";
import { expectNoAxeViolations, holdStill, SMOOTHING } from "./helpers.ts";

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
    await holdStill(page);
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
  groceries: async (page) => {
    await page.goto(`${DEMO}/groceries/2026-W43`);
    await expect(
      page.getByRole("heading", { name: "Spending insights" }),
    ).toBeVisible();
    await holdStill(page);
  },
  "groceries-list": async (page) => {
    await VIEWS.groceries!(page);
    await scrollTo(page, "Shopping list");
  },
  "groceries-insights": async (page) => {
    await VIEWS.groceries!(page);
    await scrollTo(page, "Spending insights");
  },
  "groceries-add": async (page) => {
    await VIEWS.groceries!(page);
    await page.keyboard.press("a");
    await page.getByRole("textbox", { name: "Item" }).fill("lait");
  },
  "groceries-regen": async (page) => {
    await VIEWS.groceries!(page);
    await page.keyboard.press("r");
    await expect(page.getByText(/^Nothing to update/)).toBeVisible();
  },
  "groceries-meals": async (page) => {
    await VIEWS["groceries-list"]!(page);
    await page
      .getByRole("button", { name: "Actions for Riz basmati cuit" })
      .click();
    await page.getByRole("menuitem", { name: "Planned meals" }).click();
  },
  "groceries-select": async (page) => {
    await VIEWS["groceries-list"]!(page);
    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.getByRole("checkbox", { name: "Select Oignon" }).check();
    await page.mouse.move(0, 0);
  },
  "groceries-store": async (page) => {
    await VIEWS.groceries!(page);
    await page.keyboard.press("s");
  },
  "groceries-choose": async (page) => {
    await VIEWS.groceries!(page);
    await page.getByRole("button", { name: "Choose per food" }).click();
  },
  "groceries-put": async (page) => {
    // The tick stays on this page: the demo must not change.
    await page.route("**/api/shopping-lists/*/items**", (route) =>
      route.abort(),
    );
    await VIEWS["groceries-list"]!(page);
    await page.getByLabel("Mark Riz basmati cuit as bought").click();
    await page.getByRole("button", { name: "Finish shop (1)" }).click();
    await expect(page.getByRole("dialog", { name: "Put away" })).toBeVisible();
  },
  "groceries-palette": async (page) => {
    await VIEWS.groceries!(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill("lait");
    await expect(
      page.getByRole("option", { name: /Add “lait”/ }),
    ).toBeVisible();
  },
  recipes: async (page) => {
    await page.goto(`${DEMO}/recipes`);
    await expect(dahl(page)).toBeVisible();
    await holdStill(page);
  },
  "recipes-library": async (page) => {
    await VIEWS.recipes!(page);
    await scrollToRecipes(page);
  },
  "recipes-list": async (page) => {
    await VIEWS.recipes!(page);
    await page.getByRole("button", { name: "List", exact: true }).click();
    await scrollToRecipes(page);
  },
  "recipes-empty": async (page) => {
    await VIEWS.recipes!(page);
    await page.getByRole("searchbox").fill("pizza");
    await scrollToRecipes(page);
  },
  "recipes-select": async (page) => {
    await VIEWS.recipes!(page);
    await page.keyboard.press("s");
    await scrollToRecipes(page);
    await page.getByRole("button", { name: /^Bœuf bourguignon\./ }).click();
    await page.mouse.move(0, 0);
  },
  "recipes-menu": async (page) => {
    await VIEWS.recipes!(page);
    await page
      .getByRole("button", { name: /^Actions for Dahl de lentilles/ })
      .press("Enter");
    await expect(
      page.getByRole("menuitem", { name: /^Duplicate/ }),
    ).toBeVisible();
  },
  "recipes-palette": async (page) => {
    await VIEWS.recipes!(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill("lentil");
    await expect(
      page.getByRole("option", { name: /Recipes with Lentil/ }).first(),
    ).toBeVisible();
  },
  "recipes-open": async (page) => {
    await VIEWS.recipes!(page);
    await dahl(page).click();
    await expect(
      page.getByRole("dialog").getByText("Health score").first(),
    ).toBeVisible();
    await page.mouse.move(0, 0);
  },
  "recipes-plan": async (page) => {
    await VIEWS.recipes!(page);
    await dahl(page).press("p");
    await expect(page.getByRole("dialog")).toBeVisible();
  },
  "recipes-delete": async (page) => {
    await VIEWS.recipes!(page);
    await dahl(page).press("Delete");
    await expect(page.getByRole("alertdialog")).toBeVisible();
  },
  "recipes-edit": async (page) => {
    await VIEWS.recipes!(page);
    await dahl(page).press("e");
    await expect(
      page.getByRole("textbox", { name: "Step 1 title" }),
    ).toBeVisible();
  },
  "recipes-new": async (page) => {
    await VIEWS.recipes!(page);
    await page.keyboard.press("n");
    await page.getByRole("button", { name: "Create recipe" }).click();
  },
  ingredients: async (page) => {
    await page.goto(`${DEMO}/ingredients`);
    await expect(food(page, "Avocat")).toBeVisible();
    await holdStill(page);
  },
  "ingredients-table": async (page) => {
    await VIEWS.ingredients!(page);
    await scrollTo(page, "Ingredient table");
  },
  "ingredients-compact": async (page) => {
    await VIEWS.ingredients!(page);
    await page.getByRole("button", { name: /^Compact/ }).click();
    await page.mouse.move(0, 0); // or a row lights up
    await scrollTo(page, "Ingredient table");
  },
  "ingredients-empty": async (page) => {
    await VIEWS.ingredients!(page);
    await page.getByRole("searchbox").fill("pizza");
    await scrollTo(page, "Ingredient table");
  },
  "ingredients-select": async (page) => {
    await VIEWS.ingredients!(page);
    await scrollTo(page, "Ingredient table");
    for (const name of ["Avocat", "Amandes"])
      await page.getByRole("checkbox", { name: `Select ${name}` }).check();
    await page.mouse.move(0, 0);
  },
  "ingredients-menu": async (page) => {
    await VIEWS.ingredients!(page);
    await page
      .getByRole("button", { name: "Actions for Avocat" })
      .press("Enter");
    await expect(
      page.getByRole("menuitem", { name: /^Duplicate/ }),
    ).toBeVisible();
  },
  "ingredients-palette": async (page) => {
    await VIEWS.ingredients!(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill("lentil");
    await expect(page.getByRole("option").first()).toBeVisible();
    await expect(page.getByText("CIQUAL").first()).toBeVisible();
  },
  "ingredients-open": async (page) => {
    await VIEWS.ingredients!(page);
    await food(page, "Vin rouge").press("Enter");
    await expect(
      page.getByRole("dialog").getByText(/kcal/).first(),
    ).toBeVisible();
  },
  "ingredients-edit": async (page) => {
    await VIEWS.ingredients!(page);
    await food(page, "Vin rouge").press("e");
    await expect(page.getByRole("textbox", { name: "Energy" })).toBeVisible();
  },
  "ingredients-new": async (page) => {
    await VIEWS.ingredients!(page);
    await page.keyboard.press("n");
    await page.getByRole("button", { name: "Add ingredient" }).click();
  },
  "ingredients-import": async (page) => {
    await VIEWS.ingredients!(page);
    await page.keyboard.press("i");
    await page.getByRole("combobox", { name: /CIQUAL/ }).fill("flocons d");
    await page.getByRole("option").first().click();
    await expect(
      page.getByRole("button", { name: "Review and add" }),
    ).toBeVisible();
  },
  "ingredients-compare": async (page) => {
    await VIEWS.ingredients!(page);
    await food(page, "Skyr").press("c");
    await expect(page.getByRole("table", { name: "Comparison" })).toBeVisible();
  },
  "ingredients-delete": async (page) => {
    await VIEWS.ingredients!(page);
    await food(page, "Concombre").press("Delete");
    await expect(page.getByRole("alertdialog")).toBeVisible();
  },
  "ingredients-replace": async (page) => {
    await VIEWS.ingredients!(page);
    await food(page, "Skyr").press("Delete");
    await page.locator("[role=radiogroup] label").first().click();
    await page.mouse.move(0, 0);
  },
  fridge: async (page) => {
    await page.goto(`${DEMO}/fridge/2026-W43`);
    await expect(
      page.getByRole("button", { name: /^Edit Skyr/ }),
    ).toBeVisible();
    await holdStill(page);
  },
  "fridge-meals": async (page) => {
    await VIEWS.fridge!(page);
    await page
      .locator("#meals-title")
      .evaluate((heading) => heading.scrollIntoView());
  },
  "fridge-buy": async (page) => {
    await VIEWS.fridge!(page);
    await page.getByRole("button", { name: /^To buy/ }).click();
  },
  "fridge-add": async (page) => {
    await VIEWS.fridge!(page);
    await page.keyboard.press("a");
    await page
      .getByRole("searchbox", { name: "Find an ingredient" })
      .fill("lentilles corail");
    await page.keyboard.press("Enter");
    await page.getByRole("textbox", { name: "Amount" }).fill("500");
  },
  "fridge-edit": async (page) => {
    await VIEWS.fridge!(page);
    await page.getByRole("button", { name: /^Edit Skyr/ }).click();
  },
  "fridge-meal": async (page) => {
    await VIEWS.fridge!(page);
    await page
      .getByRole("button", { name: /^Curry de pois chiches/ })
      .first()
      .click();
  },
  "fridge-budget": async (page) => {
    await VIEWS.fridge!(page);
    await page.getByRole("button", { name: /^Whole plan/ }).click();
  },
  settings: async (page) => {
    // The size of the database and the date of the build change.
    await page.route("**/api/settings/diagnostics", async (route) => {
      const json = await (await route.fetch()).json();
      json.builtAt = "2026-10-21T10:00:00Z";
      json.database.bytes = 1.9e6;
      await route.fulfill({ json });
    });
    await page.goto(`${DEMO}/targets`);
    await expect(page.getByRole("textbox", { name: "Calories" })).toHaveValue(
      "2200",
    );
    await expect(page.getByText(/built Wed 21 Oct/)).toBeVisible();
    await expect(page.getByRole("img", { name: /^Sunday: / })).toBeVisible();
    await holdStill(page);
  },
  "settings-draft": async (page) => {
    await VIEWS.settings!(page);
    await page.getByRole("textbox", { name: "Calories" }).fill("1900");
    await page.getByRole("textbox", { name: "Body weight" }).fill("72");
  },
  "settings-preview": async (page) => {
    await VIEWS.settings!(page);
    await page.keyboard.press("2");
  },
  "settings-empty": async (page) => {
    await page.route("**/api/targets", (route) =>
      route.fulfill({ json: null }),
    );
    await page.goto(`${DEMO}/targets`);
    await expect(page.getByText("No daily targets set")).toBeVisible();
    await holdStill(page);
  },
  "settings-error": async (page) => {
    await page.route("**/api/targets", (route) =>
      route.fulfill({ status: 500, json: {} }),
    );
    await page.goto(`${DEMO}/targets`);
    await expect(page.getByText("Couldn’t load your targets")).toBeVisible();
    await holdStill(page);
  },
  "settings-day": async (page) => {
    await VIEWS.settings!(page);
    await scrollTo(page, "Impact on week 43");
    await page.getByRole("img", { name: /^Saturday: / }).focus();
    await expect(page.getByRole("tooltip")).toBeVisible();
  },
  "settings-history": async (page) => {
    await VIEWS.settings!(page);
    await scrollTo(page, "Target history");
    await page
      .getByRole("button", { name: "More for Mon 28 Sep" })
      .press("Enter");
    await expect(
      page.getByRole("menuitem", { name: "Copy as text" }),
    ).toBeVisible();
  },
  "settings-about": async (page) => {
    await VIEWS.settings!(page);
    await scrollTo(page, "About this app");
  },
  "settings-display": async (page) => {
    await VIEWS.settings!(page);
    await page.keyboard.press("s");
    await page.getByText("English (Ireland)").click();
    await page.mouse.move(0, 0);
  },
  "settings-sources": async (page) => {
    await VIEWS.settings!(page);
    await page.getByRole("button", { name: "Edit Nutrition sources" }).click();
    for (const name of ["Search CIQUAL", "Search Open Food Facts"])
      await page.getByRole("switch", { name }).click();
    await page.mouse.move(0, 0);
  },
  "settings-leave": async (page) => {
    await VIEWS["settings-draft"]!(page);
    await page.getByRole("link", { name: "Groceries" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  },
  "settings-palette": async (page) => {
    await VIEWS.settings!(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill("2350");
    await expect(
      page.getByRole("option", { name: /^Set calories/ }),
    ).toBeVisible();
  },
};
/** The row of an ingredient. */
const food = (page: Page, name: string) =>
  page.locator("tbody").getByRole("row").filter({ hasText: name }).first();
const dahl = (page: Page) =>
  page.getByRole("button", { name: /^Dahl de lentilles corail\./ });
const scrollToRecipes = (page: Page) =>
  page
    .getByRole("button", { name: /^Sort/ })
    .first()
    .evaluate((button) => button.scrollIntoView());
const scrollTo = (page: Page, name: string) =>
  page
    .getByRole("heading", { name })
    .evaluate((heading) => heading.scrollIntoView());

for (const colorScheme of ["light", "dark"] as const) {
  for (const [name, open] of Object.entries(VIEWS)) {
    test(`visual: ${name} in the ${colorScheme} theme`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 1100 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.clock.setFixedTime(new Date("2026-10-23T16:10:00"));
      await open(page);
      await expect(page).toHaveScreenshot(
        `${name}-${colorScheme}.png`,
        /^(fridge|groceries|recipes|ingredients|settings)/.test(name)
          ? SMOOTHING
          : {},
      );
      await expectNoAxeViolations(page);
    });
  }
}
