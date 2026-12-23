import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import { expectNoAxeViolations } from "./helpers.ts";

// ADR-0021: the main actions of the Fridge, on the real API, in the current week.
const now = new Date();
const today = now.toLocaleDateString("en-CA");
const W = (() => {
  const day = new Date(`${today}T00:00Z`);
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7)); // its Thursday
  const start = Date.UTC(day.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((+day - start) / 86_400_000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
})();

let oats: number;
let recipe: number;

const stockOf = async (request: APIRequestContext) => {
  const { stock } = await (await request.get(`/api/fridge/${W}`)).json();
  return (stock as { ingredientId: number; place: string; grams: number }[])
    .filter(({ ingredientId }) => ingredientId === oats)
    .map(({ place, grams }) => `${place} ${grams}`);
};
const setStock = (request: APIRequestContext, grams: number) =>
  request.put("/api/fridge/stock", {
    data: {
      ingredientIds: [oats],
      stock: grams
        ? [{ ingredientId: oats, place: "pantry", grams, useBy: null }]
        : [],
    },
  });
/** The newest message is the last one. */
const undo = (page: Page) =>
  page.getByRole("button", { name: "Undo" }).last().click();

test.beforeEach(async ({ request }) => {
  const food = await request.post("/api/ingredients", {
    data: {
      name: "Fridge oats",
      category: "grains",
      kcal100g: 380,
      carbs100g: 60,
      protein100g: 12,
      fat100g: 7,
      defaultUnit: "g",
      priceCents: 120,
      pricePackQty: 500,
      pricePackUnit: "g",
    },
  });
  oats = (await food.json()).id;
  const made = await request.post("/api/recipes", {
    data: {
      name: "Fridge porridge",
      mealTypes: ["dinner"],
      servings: 1,
      ingredients: [{ ingredientId: oats, quantity: 60, unit: "g" }],
      steps: [{ title: "Cook", body: "" }],
      tools: [],
    },
  });
  recipe = (await made.json()).id;
  const entry = await request.post(`/api/plans/${W}/entries`, {
    data: { date: today, slot: "dinner", recipeId: recipe, servings: 1 },
  });
  expect(entry.ok()).toBe(true);
});

// The database is shared: leave it as found.
test.afterEach(async ({ request }) => {
  await setStock(request, 0);
  const list = await request.get(`/api/shopping-lists/${W}`);
  if (list.ok())
    for (const { id } of (await list.json()).items)
      await request.delete(`/api/shopping-lists/${W}/items/${id}`);
  await request.delete(`/api/recipes/${recipe}?unplan=true`);
  await request.delete(`/api/ingredients/${oats}`);
});

test("Fridge: add to stock, change it, remove it, and Undo", async ({
  page,
  request,
}) => {
  await page.goto(`/fridge/${W}`);
  await page.getByRole("button", { name: "Add to stock" }).first().click();
  await page
    .getByRole("searchbox", { name: "Find an ingredient" })
    .fill("fridge oats");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Amount" }).fill("200");
  await expectNoAxeViolations(page);
  await page.keyboard.press("Enter");
  const edit = page.getByRole("button", { name: /^Edit Fridge oats/ });
  await expect(edit).toBeVisible();
  expect(await stockOf(request)).toEqual(["pantry 200"]);

  await edit.click();
  await page.getByLabel("Amount in Freezer").fill("50");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(() => stockOf(request)).toHaveLength(2);

  await edit.click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(edit).toBeHidden();
  expect(await stockOf(request)).toEqual([]);
  await undo(page);
  await expect(edit).toBeVisible();
  expect((await stockOf(request)).sort()).toEqual(["freezer 50", "pantry 200"]);
});

test("Fridge: an eaten meal takes its food out, and Undo puts it back", async ({
  page,
  request,
}) => {
  await setStock(request, 200);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Mark eaten: Fridge porridge" })
    .click();
  await expect(page.getByText(/fridge updated/)).toBeVisible();
  expect(await stockOf(request)).toEqual(["pantry 140"]);
  await undo(page);
  await expect.poll(() => stockOf(request)).toEqual(["pantry 200"]);
});

test("Fridge: what is bought is put away once online, and Undo takes it back", async ({
  page,
  request,
  context,
}) => {
  await setStock(request, 20);
  await request.post(`/api/shopping-lists/${W}/generate`, {
    data: { mode: "regenerate" },
  });
  await page.goto(`/groceries/${W}`);
  await expect(page.getByText(/in stock · subtracted/)).toBeVisible();

  await context.setOffline(true);
  await page.getByLabel("Mark Fridge oats as bought").click();
  await page.getByRole("button", { name: "Finish shop (1)" }).click();
  await expect(page.getByText(/^It needs the connection/)).toBeVisible();
  const save = page.getByRole("button", { name: "Put away 1 food" });
  await expect(save).toBeDisabled();

  await context.setOffline(false);
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText("1 food put away")).toBeVisible();
  expect(await stockOf(request)).toEqual(["pantry 520"]);
  await undo(page);
  await expect(
    page.getByRole("button", { name: "Finish shop (1)" }),
  ).toBeVisible();
  expect(await stockOf(request)).toEqual(["pantry 20"]);
});
