import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import {
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  expectTapTargets,
} from "./helpers.ts";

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
    page.getByText("No ingredients yet", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "New ingredient" }).first().click();
  await expect(page).toHaveURL(/\/ingredients\/new$/);

  await page.getByRole("textbox", { name: "Name" }).fill("Oats");
  await page.getByRole("combobox", { name: "Category" }).selectOption("grains");
  await page.getByRole("spinbutton", { name: "Calories" }).fill("389");
  await page.getByRole("spinbutton", { name: "Carbs" }).fill("66");
  await page.getByRole("spinbutton", { name: "Protein" }).fill("17");
  await page.getByRole("spinbutton", { name: "Fat" }).fill("7");
  await page.getByRole("button", { name: "Save" }).click();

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
  await page.getByRole("textbox", { name: "Name" }).fill("Oats");
  await page.getByRole("combobox", { name: "Category" }).selectOption("grains");
  // Calories left empty; Fat gets a negative value.
  await page.getByRole("spinbutton", { name: "Carbs" }).fill("66");
  await page.getByRole("spinbutton", { name: "Protein" }).fill("17");
  await page.getByRole("spinbutton", { name: "Fat" }).fill("-1");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(
    page.getByText("Enter a number, 0 or more.").first(),
  ).toBeVisible();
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

  await page.goto(`/ingredients/${created.id}/edit`);
  await page.getByRole("button", { name: "Delete" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();

  const alert = page.getByRole("alert");
  await expect(alert).toContainText("This ingredient can't be deleted.");
  await expect(alert).toContainText("Porridge");

  const check = await request.get(`/api/ingredients/${created.id}`);
  expect(check.ok()).toBe(true);
});

test("SPEC-002 AC-10 (ingredient screens): no horizontal scroll, 44 px tap targets, no axe violations", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const created = await (
    await request.post("/api/ingredients", { data: oatsBody })
  ).json();

  for (const path of ["/ingredients/new", `/ingredients/${created.id}/edit`]) {
    await page.goto(path);
    await expectNoHorizontalScroll(page);
    const targets = page.locator("main a:visible, main button:visible");
    expect(await targets.count()).toBeGreaterThan(0);
    await expectTapTargets(page, targets);
    await expectNoAxeViolations(page);
  }

  // Below 1200 px the table and its panel only have to hold (ADR-0013).
  await page.goto("/ingredients");
  await expect(page.getByRole("table")).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
  await page.goto(`/ingredients/${created.id}`);
  await expect(page.getByRole("dialog", { name: "Oats" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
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
  await editor.getByRole("textbox", { name: "Name" }).fill("Turkey rice bowl");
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
  await editor.getByRole("textbox", { name: "Name" }).fill("Turkey");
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
