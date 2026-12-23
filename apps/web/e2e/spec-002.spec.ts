import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalScroll } from "./helpers.ts";

// Runs on the desktop project, against its API server and SQLite file
// (apps/web/playwright.config.ts). Every SPEC-002 test lives in this one file:
// files run in parallel, and each test here wipes the shared database.
// Recipes first: an ingredient can't be deleted while a recipe uses it (AC-9).
test.beforeEach(async ({ request }) => {
  const recipes = await (await request.get("/api/recipes")).json();
  for (const recipe of recipes) {
    const res = await request.delete(`/api/recipes/${recipe.id}?unplan=true`);
    expect(res.ok()).toBe(true);
  }
  const ingredients = await (await request.get("/api/ingredients")).json();
  for (const ingredient of ingredients) {
    const res = await request.delete(`/api/ingredients/${ingredient.id}`);
    expect(res.ok()).toBe(true);
  }
});

const oatsBody = {
  name: "Oats",
  category: "grains",
  kcal100g: 389,
  carbs100g: 66,
  protein100g: 17,
  fat100g: 7,
  defaultUnit: "g",
};

test("SPEC-002 AC-1: adding Oats through the form shows it in the list", async ({
  page,
}) => {
  await page.goto("/ingredients");
  await expect(
    page.getByRole("heading", { name: "No ingredients yet" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "New ingredient" }).first().click();
  await expect(page).toHaveURL(/\/ingredients\/new$/);

  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Oats");
  await page.getByText("Grains", { exact: true }).last().click();
  await page.getByRole("textbox", { name: "Energy" }).fill("389");
  await page.getByRole("textbox", { name: "Carbs" }).fill("66");
  await page.getByRole("textbox", { name: "Protein" }).fill("17");
  await page.getByRole("textbox", { name: "Fat" }).fill("7");
  await page.getByRole("button", { name: "Add ingredient" }).click();

  await expect(page).toHaveURL(/\/ingredients$/);
  const row = page.getByRole("row").filter({ hasText: "Oats" });
  await expect(row).toContainText("Grains");
  await expect(row).toContainText("389");
  // A manual entry is the norm, so it shows no source chip (AC-15).
  await expect(row).not.toContainText("Manual");
});

test("SPEC-002 AC-2: invalid input shows field errors and saves nothing", async ({
  page,
  request,
}) => {
  await page.goto("/ingredients/new");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Oats");
  // The energy left empty; Fat gets a negative value.
  await page.getByRole("textbox", { name: "Carbs" }).fill("66");
  await page.getByRole("textbox", { name: "Protein" }).fill("17");
  await page.getByRole("textbox", { name: "Fat" }).fill("-1");
  await page.getByRole("button", { name: "Add ingredient" }).click();

  await expect(page.getByText("Enter the kcal per 100 g")).toBeVisible();
  await expect(page.getByText("Can’t be negative")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Energy" })).toBeFocused();
  await expect(page).toHaveURL(/\/ingredients\/new$/);

  const res = await request.get("/api/ingredients");
  expect(await res.json()).toEqual([]);
});

test("SPEC-002 AC-9: an ingredient used by a recipe can't be deleted", async ({
  page,
  request,
}) => {
  const created = await (
    await request.post("/api/ingredients", { data: oatsBody })
  ).json();
  const recipeRes = await request.post("/api/recipes", {
    data: {
      name: "Porridge",
      mealTypes: ["breakfast"],
      servings: 2,
      ingredients: [{ ingredientId: created.id, quantity: 200, unit: "g" }],
      steps: [{ title: "Cook", body: "" }],
      tools: [],
    },
  });
  expect(recipeRes.ok()).toBe(true);

  await page.goto(`/ingredients/${created.id}`);
  await page.getByRole("button", { name: "Delete…" }).click();
  const dialog = page.getByRole("dialog", { name: /is used in 1 recipe/ });
  await expect(dialog).toContainText("Not deleted.");
  await expect(dialog).toContainText("Porridge");
  await dialog.getByRole("button", { name: "Keep" }).click();
  await expect(dialog).toBeHidden();

  const check = await request.get(`/api/ingredients/${created.id}`);
  expect(check.ok()).toBe(true);
});

test("SPEC-002 AC-10 (ingredient screens): no horizontal scroll, no axe violations", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const created = await (
    await request.post("/api/ingredients", { data: oatsBody })
  ).json();

  // Below 1200 px the table and its windows only have to hold (ADR-0013).
  await page.goto("/ingredients");
  await expect(page.getByRole("table")).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
  for (const [path, name] of [
    [`/ingredients/${created.id}`, "Oats"],
    [`/ingredients/${created.id}/edit`, "Edit ingredient"],
    ["/ingredients/new", "New ingredient"],
    ["/ingredients/import", "Import an ingredient"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("dialog", { name })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoAxeViolations(page);
  }
});

const ingredient = (
  name: string,
  category: string,
  [kcal100g, carbs100g, protein100g, fat100g]: number[],
) => ({
  name,
  category,
  kcal100g,
  carbs100g,
  protein100g,
  fat100g,
  defaultUnit: "g",
});

test("SPEC-002 AC-3: a recipe made in the editor is saved under its meal type, with nutrition per serving", async ({
  page,
  request,
}) => {
  // Turkey as in the nutritionPerServing unit test, plus rice and asparagus.
  for (const body of [
    ingredient("Turkey", "protein", [135, 0, 30, 1]),
    ingredient("Rice", "grains", [130, 28, 2.7, 0.3]),
    ingredient("Asparagus", "veggies", [20, 3.9, 2.2, 0.1]),
  ]) {
    const res = await request.post("/api/ingredients", { data: body });
    expect(res.ok()).toBe(true);
  }

  await page.goto("/recipes/new");
  const editor = page.getByRole("dialog", { name: "New recipe" });
  await editor
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Turkey rice bowl");
  await editor.getByText("Lunch", { exact: true }).click();
  await editor.getByText("Dinner", { exact: true }).click();
  // From the keyboard: type, Enter to pick, the quantity, Enter for the next one.
  await editor.getByRole("combobox", { name: "Ingredient 1" }).click();
  for (const [text, quantity] of [
    ["turk", "200"],
    ["ric", "150"],
    ["aspa", "100"],
  ] as const) {
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
    await page.keyboard.type(quantity);
    if (text !== "aspa") await page.keyboard.press("Enter");
  }
  await expect(
    editor.getByRole("complementary").getByText("243", { exact: true }),
  ).toBeVisible();
  await editor
    .getByRole("textbox", { name: "Step 1 title" })
    .fill("Cook the rice");
  await editor.getByRole("button", { name: "Add step" }).click();
  await page.keyboard.type("Sear the turkey");
  await editor.getByRole("button", { name: "Create recipe" }).click();

  await expect(page).toHaveURL(/\/recipes\/\d+$/);
  await expect(
    page.getByRole("dialog", { name: "Turkey rice bowl" }),
  ).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").pop();
  const lunch = await (await request.get("/api/recipes?mealType=lunch")).json();
  expect(lunch.map((r: { name: string }) => r.name)).toEqual([
    "Turkey rice bowl",
  ]);
  const dinner = await (
    await request.get("/api/recipes?mealType=dinner")
  ).json();
  expect(dinner).toEqual([]);

  const recipe = await (await request.get(`/api/recipes/${id}`)).json();
  expect(recipe.servings).toBe(2);
  expect(recipe.ingredients).toHaveLength(3);
  expect(recipe.steps.map((s: { title: string }) => s.title)).toEqual([
    "Cook the rice",
    "Sear the turkey",
  ]);
  // Σ(grams × per 100 g ÷ 100) ÷ 2 servings.
  const n = recipe.nutritionPerServing;
  expect(n.kcal).toBeCloseTo((270 + 195 + 20) / 2);
  expect(n.carbs).toBeCloseTo((0 + 42 + 3.9) / 2);
  expect(n.protein).toBeCloseTo((60 + 4.05 + 2.2) / 2);
  expect(n.fat).toBeCloseTo((2 + 0.45 + 0.1) / 2);
});

test("SPEC-002 AC-10 (recipe editor): no horizontal scroll, no axe violations", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const oats = await (
    await request.post("/api/ingredients", { data: oatsBody })
  ).json();
  const recipe = await (
    await request.post("/api/recipes", {
      data: {
        name: "Porridge",
        mealTypes: ["breakfast"],
        servings: 2,
        ingredients: [{ ingredientId: oats.id, quantity: 80, unit: "g" }],
        steps: [{ title: "Cook", body: "Simmer 5 min" }],
        tools: [{ name: "Pot" }],
      },
    })
  ).json();

  for (const [path, title] of [
    ["/recipes/new", "New recipe"],
    [`/recipes/${recipe.id}/edit`, "Edit recipe"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("dialog", { name: title })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoAxeViolations(page);
  }
});

// Ten recipes, three of them with "chick" in the name in different cases.
const LIBRARY = [
  ["Chicken curry", "dinner"],
  ["Grilled CHICKEN salad", "lunch"],
  ["Spiced chickpea stew", "lunch"],
  ["Porridge", "breakfast"],
  ["Overnight oats", "breakfast"],
  ["Turkey rice bowl", "lunch"],
  ["Salmon poke bowl", "dinner"],
  ["Apple and peanut butter", "snack"],
  ["Greek yoghurt", "snack"],
  ["Lentil soup", "dinner"],
] as const;

const seedLibrary = async (request: APIRequestContext) => {
  for (const [name, mealType] of LIBRARY) {
    const res = await request.post("/api/recipes", {
      data: {
        name,
        mealTypes: [mealType],
        servings: 1,
        ingredients: [],
        steps: [],
        tools: [],
      },
    });
    expect(res.ok()).toBe(true);
  }
};

const cards = (page: Page) =>
  page.getByRole("list", { name: "Recipes" }).getByRole("listitem");

test('SPEC-002 AC-4: searching "chick" shows only the names containing it, in any case', async ({
  page,
  request,
}) => {
  await seedLibrary(request);
  await page.goto("/recipes");
  await expect(cards(page)).toHaveCount(10);

  await page.keyboard.press("/");
  await page.keyboard.type("chick");
  await expect(cards(page)).toHaveCount(3);
  for (const name of [
    "Chicken curry",
    "Grilled CHICKEN salad",
    "Spiced chickpea stew",
  ]) {
    await expect(cards(page).filter({ hasText: name })).toHaveCount(1);
  }
});

test("SPEC-002 AC-5: the Lunch tab shows only lunch recipes; All restores the list", async ({
  page,
  request,
}) => {
  await seedLibrary(request);
  await page.goto("/recipes");
  await expect(cards(page)).toHaveCount(10);

  await page.getByRole("button", { name: "Lunch 3" }).click();
  await expect(cards(page)).toHaveCount(3);
  await expect(cards(page).filter({ hasText: "Lunch" })).toHaveCount(3);

  await page.getByRole("button", { name: "All 10" }).click();
  await expect(cards(page)).toHaveCount(10);
});

test("SPEC-002 AC-7: switching to the list changes the layout and is remembered after a reload", async ({
  page,
  request,
}) => {
  await seedLibrary(request);
  await page.goto("/recipes");
  await expect(cards(page)).toHaveCount(10);
  const areSideBySide = async () => {
    const [a, b] = [cards(page).nth(0), cards(page).nth(1)];
    return (await a.boundingBox())!.y === (await b.boundingBox())!.y;
  };

  await expect.poll(areSideBySide).toBe(true);
  await page.keyboard.press("g");
  await expect.poll(areSideBySide).toBe(false);
  await page.reload();
  await expect(cards(page)).toHaveCount(10);
  await expect.poll(areSideBySide).toBe(false);
});

// Below 1200 px the page only has to hold (ADR-0013).
test("SPEC-002 AC-10 (recipe list): no horizontal scroll, no axe violations", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // The empty library, then the list.
  await page.goto("/recipes");
  await expect(page.getByText("Your library is empty")).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);

  await seedLibrary(request);
  await page.reload();
  await expect(cards(page)).toHaveCount(10);
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

// Turkey as in AC-6: 200 g for 2 servings, with every section filled.
const seedTurkey = async (request: APIRequestContext) => {
  const turkey = await (
    await request.post("/api/ingredients", {
      data: ingredient("Turkey", "protein", [135, 0, 30, 1]),
    })
  ).json();
  const res = await request.post("/api/recipes", {
    data: {
      name: "Grilled turkey",
      mealTypes: ["lunch"],
      servings: 2,
      rating: 4,
      ingredients: [{ ingredientId: turkey.id, quantity: 200, unit: "g" }],
      steps: [{ title: "Grill", body: "6 min a side" }],
      tools: [{ name: "Grill pan" }],
      notes: "Rest it 5 min.",
    },
  });
  expect(res.ok()).toBe(true);
  return (await res.json()) as { id: number; healthScore: number };
};

const panel = (page: Page) =>
  page.getByRole("dialog", { name: "Grilled turkey" });

test("SPEC-002 AC-6: + on Servings makes 3 servings and 300 g; nutrition per serving is unchanged", async ({
  page,
  request,
}) => {
  const recipe = await seedTurkey(request);
  await page.goto(`/recipes/${recipe.id}`);
  const nutrition = panel(page).getByRole("complementary");
  await expect(panel(page).getByText("200 g", { exact: true })).toBeVisible();
  // 200 g × 135 kcal ÷ 100 ÷ 2 servings.
  await expect(nutrition.getByText("135 kcal").first()).toBeVisible();

  await page.getByRole("button", { name: "More servings" }).click();
  await expect(panel(page).getByText("300 g", { exact: true })).toBeVisible();
  await expect(nutrition.getByText("135 kcal").first()).toBeVisible();
});

test("SPEC-002 US-5: a click on a star saves my rating", async ({
  page,
  request,
}) => {
  const recipe = await seedTurkey(request);
  await page.goto(`/recipes/${recipe.id}`);
  await expect(panel(page).getByText("Your rating 4 / 5")).toBeVisible();
  await panel(page).getByTitle("2 / 5").click();
  await expect(panel(page).getByText("Your rating 2 / 5")).toBeVisible();
  const saved = await (await request.get(`/api/recipes/${recipe.id}`)).json();
  expect(saved).toMatchObject({ rating: 2, notes: "Rest it 5 min." });
});

test("SPEC-002: steps move by drag and drop, and Ctrl Enter saves over the panel", async ({
  page,
  request,
}) => {
  // Tall: near the edges, the browser scrolls while dragging.
  await page.setViewportSize({ width: 1280, height: 1000 });
  const recipe = await seedTurkey(request);
  const data = {
    ...(await (await request.get(`/api/recipes/${recipe.id}`)).json()),
    steps: ["Grill", "Rest", "Slice"].map((title) => ({ title, body: "" })),
  };
  await request.patch(`/api/recipes/${recipe.id}`, { data });
  await page.goto(`/recipes/${recipe.id}`);
  await expect(panel(page).getByText("Grill", { exact: true })).toBeVisible();
  await page.keyboard.press("e");
  const editor = page.getByRole("dialog", { name: "Edit recipe" });
  await expect(page).toHaveURL(`/recipes/${recipe.id}/edit`);

  const row = (n: number) =>
    editor.getByRole("listitem").filter({
      has: page.getByRole("textbox", { name: `Step ${n} title` }),
    });
  // The dialog may still be moving when the mouse goes down: then nothing is dragged.
  await expect(async () => {
    await editor
      .getByRole("button", { name: "Add ingredient" })
      .evaluate((button) => button.scrollIntoView());
    const from = (await row(1).getByRole("button").first().boundingBox())!;
    const to = (await row(3).boundingBox())!;
    await page.mouse.move(from.x + 10, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(to.x + 60, to.y + to.height - 8, { steps: 8 });
    await page.mouse.up();
    await expect(
      editor.getByRole("textbox", { name: "Step 3 title" }),
    ).toHaveValue("Grill", { timeout: 1000 });
  }).toPass();

  await page.keyboard.press("Control+Enter");
  await expect(editor).toBeHidden();
  await expect(page).toHaveURL(`/recipes/${recipe.id}`);
  await expect(
    panel(page).getByRole("listitem").filter({ hasText: "Rest" }).last(),
  ).toBeVisible();
  const saved = await (await request.get(`/api/recipes/${recipe.id}`)).json();
  expect(saved.steps.map((s: { title: string }) => s.title)).toEqual([
    "Rest",
    "Slice",
    "Grill",
  ]);
});

test("SPEC-002: Esc in the editor asks before it discards", async ({
  page,
  request,
}) => {
  const recipe = await seedTurkey(request);
  await page.goto(`/recipes/${recipe.id}/edit`);
  const editor = page.getByRole("dialog", { name: "Edit recipe" });
  await editor
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Turkey");
  await page.keyboard.press("Escape");
  await expect(editor.getByText("Discard your changes?")).toBeVisible();
  await editor.getByRole("button", { name: "Discard" }).click();
  await expect(editor).toBeHidden();
  await expect(panel(page)).toBeVisible();
});

test("SPEC-002: from its card, a recipe is planned, then deleted with its meal, and Undo brings both back", async ({
  page,
  request,
}) => {
  const recipe = await seedTurkey(request);
  const planned = async () => {
    const [found] = await (await request.get("/api/recipes")).json();
    return found?.plannedMeals.length;
  };
  await page.goto("/recipes");
  await cards(page).getByRole("button").first().focus();
  await page.keyboard.press("p");
  await expect(page.getByRole("dialog", { name: "Add to plan" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Added/)).toBeVisible();
  expect(await planned()).toBe(1);

  // The focus came back to the card.
  await page.keyboard.press("Delete");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Used in 1 planned meal");
  await expectNoAxeViolations(page);
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(cards(page)).toHaveCount(0);
  expect(await planned()).toBeUndefined();

  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(cards(page)).toHaveCount(1);
  expect(await planned()).toBe(1);
  expect((await request.get(`/api/recipes/${recipe.id}`)).status()).toBe(200);
});

test("SPEC-002: a recipe is duplicated from its card, and Undo erases the copy", async ({
  page,
  request,
}) => {
  await seedTurkey(request);
  await page.goto("/recipes");
  await cards(page).getByRole("button").first().press("d");
  await expect(cards(page)).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: /^Grilled turkey \(copy\)\./ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cards(page)).toHaveCount(1);
  expect(await (await request.get("/api/recipes")).json()).toHaveLength(1);
});

test("SPEC-002: Mark cooked saves today, and Undo takes it off", async ({
  page,
  request,
}) => {
  const { id } = await seedTurkey(request);
  const lastCooked = async () =>
    (await (await request.get(`/api/recipes/${id}`)).json()).lastCooked;
  await page.clock.setFixedTime(new Date("2026-10-23T16:10:00"));
  await page.goto(`/recipes/${id}`);
  await panel(page).getByRole("button", { name: "Mark cooked" }).click();
  await expect.poll(lastCooked).toBe("2026-10-23");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(lastCooked).toBeNull();
});

test("SPEC-002: several recipes become favourites, then are deleted, and Undo brings them back", async ({
  page,
  request,
}) => {
  await seedLibrary(request);
  await page.goto("/recipes");
  await expect(cards(page)).toHaveCount(10);
  await page.keyboard.press("s");
  const card = (n: number) => cards(page).nth(n).getByRole("button").first();
  await card(0).click();
  await card(2).click({ modifiers: ["Shift"] });
  const bar = page.getByRole("region", { name: "Selection" });
  await expect(bar).toContainText("3recipes selected");
  await bar.getByRole("button", { name: "Favourite" }).click();
  await expect
    .poll(async () => {
      const all = await (await request.get("/api/recipes")).json();
      return all.filter((r: { favourite: boolean }) => r.favourite).length;
    })
    .toBe(3);

  await bar.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: /^Delete/ })
    .click();
  await expect(cards(page)).toHaveCount(7);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(cards(page)).toHaveCount(10);
});

test("SPEC-002: the palette finds a recipe by its ingredient and opens it", async ({
  page,
  request,
}) => {
  const { id } = await seedTurkey(request);
  await seedLibrary(request);
  await page.goto("/recipes");
  await expect(cards(page)).toHaveCount(11);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("turkey");
  await page.getByRole("option", { name: /Recipes with Turkey/ }).click();
  await expect(cards(page)).toHaveCount(2); // one by its name, one by its ingredient

  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("grilled tur");
  await page.getByRole("option", { name: /^Grilled turkey/ }).click();
  await expect(page).toHaveURL(`/recipes/${id}`);
  await expect(panel(page)).toBeVisible();
});

test("SPEC-002: a recipe opens over the library where it was; Esc and Back close it", async ({
  page,
  request,
}) => {
  await seedLibrary(request);
  await page.goto("/recipes");
  await cards(page).last().getByRole("button").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const top = await page.evaluate(() => scrollY);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL("/recipes");
  expect(await page.evaluate(() => scrollY)).toBe(top);

  await cards(page).last().getByRole("button").first().click();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toBeHidden();
});

test("SPEC-002: /recipes/999 says it can’t be opened, over the library", async ({
  page,
}) => {
  await page.goto("/recipes/999");
  await expect(page.getByRole("alert")).toContainText(
    "Couldn’t open this recipe",
  );
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL("/recipes");
});

test("SPEC-002 AC-10 (recipe panel): no horizontal scroll, no axe violations", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const recipe = await seedTurkey(request);
  await page.goto(`/recipes/${recipe.id}`);
  await expect(panel(page)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

test("SPEC-002 AC-11 to AC-14: the ingredient table is by name, and search, a category tab and the sort narrow and reorder it", async ({
  page,
  request,
}) => {
  for (const body of [
    ingredient("Oats", "grains", [389, 66, 17, 7]),
    ingredient("Oat milk", "dairy", [46, 6.7, 1, 1.5]),
    ingredient("Egg", "protein", [143, 0.7, 12.6, 9.5]),
  ]) {
    const res = await request.post("/api/ingredients", { data: body });
    expect(res.ok()).toBe(true);
  }
  const rows = page.locator("tbody").getByRole("row");
  const search = page.getByRole("searchbox", { name: "Search ingredients" });

  await page.goto("/ingredients");
  await expect(rows).toHaveText([/^Egg/, /^Oat milk/, /^Oats/]);

  await search.fill("OAT");
  await expect(rows).toHaveText([/^Oat milk/, /^Oats/]);
  await search.fill("pizza");
  await expect(page.getByText("No ingredients match “pizza”")).toBeVisible();
  await search.fill("");

  await page.getByRole("button", { name: "Grains 1" }).click();
  await expect(rows).toHaveText([/^Oats/]);
  await page.getByRole("button", { name: "All 3" }).click();
  await expect(rows).toHaveCount(3);

  await page.getByRole("button", { name: /^Energy/ }).click();
  await expect(rows).toHaveText([/^Oats/, /^Egg/, /^Oat milk/]);
});

type Saved = { id: number; name: string; category: string; kcal100g: number };

/** Oats, barley and rice; the porridge uses the oats. */
const seedPantry = async (request: APIRequestContext) => {
  const ids: number[] = [];
  for (const body of [
    ingredient("Oats", "grains", [389, 66, 17, 7]),
    ingredient("Barley", "grains", [354, 73, 12, 2]),
    ingredient("Rice", "grains", [130, 28, 3, 0]),
  ])
    ids.push(
      (await (await request.post("/api/ingredients", { data: body })).json())
        .id,
    );
  const [oats, barley] = ids;
  const recipe = await request.post("/api/recipes", {
    data: {
      name: "Porridge",
      mealTypes: ["breakfast"],
      servings: 2,
      ingredients: [{ ingredientId: oats, quantity: 80, unit: "g" }],
      steps: [],
      tools: [],
    },
  });
  expect(recipe.ok()).toBe(true);
  return {
    oats,
    barley,
    pantry: async (): Promise<Saved[]> =>
      (await request.get("/api/ingredients")).json(),
    /** The ingredients of the porridge. */
    used: async () => {
      const { id } = await recipe.json();
      const saved = await (await request.get(`/api/recipes/${id}`)).json();
      return saved.ingredients.map(
        (line: { ingredientId: number }) => line.ingredientId,
      );
    },
  };
};
const foodRow = (page: Page, name: string) =>
  page.locator("tbody").getByRole("row", { name: new RegExp(` ${name}`) });
const undo = (page: Page) =>
  page.getByRole("button", { name: "Undo" }).last().click();

test("SPEC-002: an ingredient is edited from its row, which gets the focus back, and Undo restores it", async ({
  page,
  request,
}) => {
  const { pantry } = await seedPantry(request);
  const kcal = async () =>
    (await pantry()).find(({ name }) => name === "Rice")?.kcal100g;
  await page.goto("/ingredients");
  await foodRow(page, "Rice").press("e");
  await page.getByRole("textbox", { name: "Energy" }).fill("124");
  await page.keyboard.press("Control+Enter");
  await expect(foodRow(page, "Rice")).toContainText("124");
  expect(await kcal()).toBe(124);
  await expect(foodRow(page, "Rice")).toBeFocused();

  await undo(page);
  await expect(foodRow(page, "Rice")).toContainText("130");
  expect(await kcal()).toBe(130);
});

test("SPEC-002: an unused ingredient is deleted, the focus goes to the next row, and Undo brings it back", async ({
  page,
  request,
}) => {
  const { pantry } = await seedPantry(request);
  await page.goto("/ingredients");
  await foodRow(page, "Barley").press("Delete");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Not used in any recipe");
  await expectNoAxeViolations(page);
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(foodRow(page, "Barley")).toHaveCount(0);
  await expect(foodRow(page, "Oats")).toBeFocused();
  expect(await pantry()).toHaveLength(2);

  await undo(page);
  await expect(foodRow(page, "Barley")).toHaveCount(1);
  expect(await pantry()).toHaveLength(3);
});

test("SPEC-002: a used ingredient is replaced in its recipe, then deleted, and Undo puts both back", async ({
  page,
  request,
}) => {
  const { oats, barley, pantry, used } = await seedPantry(request);
  await page.goto("/ingredients");
  await foodRow(page, "Oats").press("Delete");
  const dialog = page.getByRole("dialog", { name: /is used in 1 recipe/ });
  await dialog.getByText("Barley", { exact: true }).click();
  await expect(dialog.getByRole("table")).toContainText("Porridge");
  await expectNoAxeViolations(page);
  await dialog
    .getByRole("button", { name: "Replace in 1 recipe and delete" })
    .click();
  await expect(foodRow(page, "Oats")).toHaveCount(0);
  await expect(foodRow(page, "Barley")).toBeFocused();
  expect(await used()).toEqual([barley]);
  expect(await pantry()).toHaveLength(2);

  await undo(page);
  await expect(foodRow(page, "Oats")).toHaveCount(1);
  await expect.poll(used).toEqual([oats]);
});

test("SPEC-002: selected ingredients change category together, and Undo moves them back", async ({
  page,
  request,
}) => {
  const { pantry } = await seedPantry(request);
  const moved = async () =>
    (await pantry())
      .filter(({ category }) => category === "others")
      .map(({ name }) => name)
      .sort();
  await page.goto("/ingredients");
  for (const name of ["Barley", "Rice"])
    await page.getByRole("checkbox", { name: `Select ${name}` }).check();
  const bar = page.getByRole("region", { name: "Selection" });
  await bar.getByRole("button", { name: "Category" }).press("Enter");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.getByRole("menuitem", { name: "Others" }).press("Enter");
  await expect.poll(moved).toEqual(["Barley", "Rice"]);

  await undo(page);
  await expect.poll(moved).toEqual([]);
});

test("SPEC-002: an ingredient is duplicated from its row, the copy gets the focus, and Undo erases it", async ({
  page,
  request,
}) => {
  const { pantry } = await seedPantry(request);
  await page.goto("/ingredients");
  await foodRow(page, "Rice").press("d");
  await expect(foodRow(page, "Rice \\(copy\\)")).toBeFocused();
  expect(await pantry()).toHaveLength(4);

  await undo(page);
  await expect(foodRow(page, "Rice")).toHaveCount(1);
  await expect.poll(async () => (await pantry()).length).toBe(3);
});

test("SPEC-002: the live preview of the ingredient editor is never cut on its right", async ({
  page,
  request,
}) => {
  await request.post("/api/ingredients", {
    data: ingredient(
      "A rather long name for an ingredient",
      "others",
      [889, 88.8, 77.7, 66.6],
    ),
  });
  await page.goto("/ingredients");
  await foodRow(page, "A rather").press("e");
  const live = page.getByRole("complementary", { name: "Live preview" });
  await expect(live).toContainText("889");
  // 17 px: the scroll bar of a low window, which this browser doesn't show.
  const room = await live.evaluate((side) => {
    side.style.paddingRight = "37px";
    return side.clientWidth - side.scrollWidth;
  });
  expect(room).toBe(0);
});
