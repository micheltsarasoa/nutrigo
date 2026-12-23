import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import { expectNoAxeViolations } from "./helpers.ts";

// SPEC-004 AC-1 to AC-6, AC-8, AC-11 on the desktop project. The browser clock is fixed at
// Wed 2026-09-30 12:00 (2026-W40). The API server runs on the real clock, so the page takes
// "today", the next meal and past days from the browser; the API only does the sums.
test.beforeEach(async ({ page, request }) => {
  await page.clock.install({ time: new Date("2026-09-30T12:00:00") });
  await wipe(request);
});
test.afterEach(async ({ request }) => wipe(request));

async function wipe(request: APIRequestContext) {
  const plan = await (await request.get("/api/plans/2026-W40")).json();
  for (const day of plan.days)
    for (const entry of Object.values<{ id: number }[]>(day.slots).flat())
      await request.delete(`/api/plans/2026-W40/entries/${entry.id}`);
  for (const r of await (await request.get("/api/recipes")).json())
    await request.delete(`/api/recipes/${r.id}`);
  for (const i of await (await request.get("/api/ingredients")).json())
    await request.delete(`/api/ingredients/${i.id}`);
}

// Rice: 100 kcal, 10 g carbs, 5 g protein, 2 g fat per 100 g, so a recipe of N g is N kcal.
async function seed(request: APIRequestContext) {
  const rice = await (
    await request.post("/api/ingredients", {
      data: {
        name: "Rice",
        category: "grains",
        kcal100g: 100,
        carbs100g: 10,
        protein100g: 5,
        fat100g: 2,
        defaultUnit: "g",
      },
    })
  ).json();
  const meals = [
    ["Porridge", "breakfast", 300, "2026-09-30"],
    ["Chicken curry", "lunch", 450, "2026-09-30"],
    ["Apple", "snack", 200, "2026-09-30"],
    ["Lasagne", "dinner", 1200, "2026-09-30"],
    ["Feast", "dinner", 1800, "2026-09-29"],
  ] as const;
  for (const [name, mealType, grams, date] of meals) {
    const recipe = await (
      await request.post("/api/recipes", {
        data: {
          name,
          mealTypes: [mealType],
          servings: 1,
          ingredients: [{ ingredientId: rice.id, quantity: grams, unit: "g" }],
          steps: [{ title: "Cook", body: "" }],
          tools: [],
        },
      })
    ).json();
    const entry = await (
      await request.post("/api/plans/2026-W40/entries", {
        data: { date, slot: mealType, recipeId: recipe.id, servings: 1 },
      })
    ).json();
    // Tuesday was eaten (the API only refuses days after its own today).
    if (date === "2026-09-29")
      await request.post(`/api/plans/2026-W40/entries/${entry.id}/eaten`);
  }
  await request.put("/api/targets", {
    data: { kcal: 2990, carbs: 325, protein: 75, fat: 44 },
  });
}

// The settings default to fr-FR, so 2990 reads "2 990" (C-1).
const fr = (n: number) => new Intl.NumberFormat("fr-FR").format(n);
const rings = (page: Page, eaten: number, planned: number, goal = 2990) =>
  page.getByRole("img", {
    name: `${fr(eaten)} kcal eaten and ${fr(planned)} planned, goal ${fr(goal)}`,
  });

test("SPEC-004 AC-1: the rings show 0 eaten of 2990 and 2150 planned", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/");
  await expect(rings(page, 0, 2150)).toBeVisible();
  await expectNoAxeViolations(page);
});

test("SPEC-004 AC-2 and AC-4: eat the breakfast, then take it back", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/");
  await page.getByRole("button", { name: "Mark eaten: Porridge" }).click();
  await expect(rings(page, 300, 1850)).toBeVisible();
  await page.getByRole("button", { name: "Mark Porridge not eaten" }).click();
  await expect(rings(page, 0, 2150)).toBeVisible();
});

test("SPEC-004 AC-3: correct an eaten meal to 1.5 servings", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/");
  await page.getByRole("button", { name: "Mark eaten: Chicken curry" }).click();
  await expect(rings(page, 450, 1700)).toBeVisible();
  await page.getByRole("button", { name: "Edit Chicken curry" }).click();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(rings(page, 675, 1700)).toBeVisible();
});

test("SPEC-004 AC-5: over the goal, the card says by how much", async ({
  page,
  request,
}) => {
  await seed(request);
  await request.put("/api/targets", {
    data: { kcal: 100, carbs: 325, protein: 75, fat: 44 },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Mark eaten: Porridge" }).click();
  await expect(page.getByText("200 kcal over your goal")).toBeVisible();
});

test("SPEC-004 AC-6: without targets, totals and a link to /targets", async ({
  page,
  request,
}) => {
  await seed(request);
  // The API can't clear the targets, so the page gets the reply of a new database.
  await page.route("**/api/targets", (route) => route.fulfill({ json: null }));
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Set targets" })).toHaveAttribute(
    "href",
    "/targets",
  );
  await expect(page.getByRole("img")).toHaveCount(0);
});

test("SPEC-004 AC-8 and AC-11: the week chart, and the next meal at 12:00", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/");
  await expect(
    page
      .getByRole("button", {
        name: `Tue 29 Sep 2026: ${fr(1800)} kcal eaten`,
        exact: true,
      })
      .last(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Lunch Next meal" }),
  ).toBeVisible();
});

test("Today: copy yesterday's dinner, repeat a frequent food, follow the advice", async ({
  page,
  request,
}) => {
  await seed(request);
  const plan = await (await request.get("/api/plans/2026-W40")).json();
  const dinner = plan.days[2].slots.dinner[0];
  await request.delete(`/api/plans/2026-W40/entries/${dinner.id}`);
  await page.goto("/");
  await expect(rings(page, 0, 950)).toBeVisible();
  await page
    .getByRole("button", {
      name: `Copy yesterday’s · 1 item, ${fr(1800)} kcal`,
    })
    .click();
  await expect(rings(page, 1800, 950)).toBeVisible();
  await page.getByTitle("Add Feast to Lunch").click();
  await expect(rings(page, 3600, 950)).toBeVisible();
  // 4550 kcal against 2990: the curry, the largest planned meal, has to go.
  await expect(page.getByRole("button", { name: "Remove it" })).toBeVisible();
  await expectNoAxeViolations(page);
});

test("Today: the meal menu, move, delete, and Undo after each", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/");
  await expect(rings(page, 0, 2150)).toBeVisible();
  const message = page.getByRole("status");
  const undo = page.getByRole("button", { name: "Undo" });

  // The menu is placed under its button and works from the keyboard.
  const more = page.getByRole("button", { name: "More actions for Dinner" });
  await more.press("Enter");
  const menu = page.getByRole("menu", { name: "More actions for Dinner" });
  await expect(menu.getByRole("menuitem", { name: /^Add to/ })).toBeFocused();
  const [button, box] = [await more.boundingBox(), await menu.boundingBox()];
  expect(
    Math.abs(button!.x + button!.width - box!.x - box!.width),
  ).toBeLessThan(2);
  await expectNoAxeViolations(page);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(more).toBeFocused();

  await more.click();
  await menu.getByRole("menuitem", { name: /^Mark all eaten/ }).click();
  await expect(rings(page, 1200, 950)).toBeVisible();
  await undo.click();
  await expect(rings(page, 0, 2150)).toBeVisible();
  await expect(message).toContainText("Undone");

  await more.click();
  await menu.getByRole("menuitem", { name: "Clear dinner" }).click();
  await expect(message).toContainText("Cleared Dinner · 1 item");
  await expect(rings(page, 0, 950)).toBeVisible();
  await undo.click();
  await expect(rings(page, 0, 2150)).toBeVisible();

  // The row's buttons show when it is hovered.
  const apple = page.getByRole("button", { name: /^Apple, .* Edit$/ });
  await apple.hover();
  await page
    .getByRole("button", { name: "Move Apple to another meal" })
    .click();
  await page
    .getByRole("menu", { name: "Move to" })
    .getByRole("menuitem", { name: "Breakfast" })
    .click();
  const breakfast = page.getByRole("region", { name: "Breakfast" });
  await expect(breakfast.getByText("2 items")).toBeVisible();

  await apple.hover();
  await page.getByRole("button", { name: "Delete Apple" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(breakfast.getByText("1 item")).toBeVisible();
  await expect(rings(page, 0, 1950)).toBeVisible();
  // Undo the deletion only: the apple is back in the breakfast it was moved to.
  await undo.last().click();
  await expect(breakfast.getByText("2 items")).toBeVisible();
  // Each message leaves by itself.
  await page.mouse.move(0, 0);
  await expect(undo).toHaveCount(0, { timeout: 7000 });
});

test("Today: add from the dialog, and in one go from the palette", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/");
  await expect(rings(page, 0, 2150)).toBeVisible();
  await page.keyboard.press("n");
  const dialog = page.getByRole("dialog", { name: "Add food" });
  await expect(dialog.getByRole("option", { name: /^Rice/ })).toBeVisible();
  await expect(dialog.getByRole("combobox")).toBeFocused();
  await page.keyboard.type("rice");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("spinbutton")).toBeFocused();
  await page.keyboard.type("250");
  await expect(dialog.getByText(/after saving/)).toContainText("250 / 2");
  await expectNoAxeViolations(page);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(rings(page, 250, 2150)).toBeVisible();

  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("rice 150 breakfast");
  await expect(
    page.getByRole("option", { name: /Add Rice 150 g to Breakfast/ }),
  ).toBeVisible();
  await expectNoAxeViolations(page);
  await page.keyboard.press("Enter");
  await expect(rings(page, 400, 2150)).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "Added Rice 150 g to Breakfast",
  );
});

test("Today: duplicate a row, and move between days", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/");
  await expect(rings(page, 0, 2150)).toBeVisible();
  await page.getByRole("button", { name: /^Apple, .* Edit$/ }).hover();
  await page.getByRole("button", { name: "Duplicate Apple" }).click();
  // The copy counts as eaten, like the prototype.
  await expect(rings(page, 200, 2150)).toBeVisible();

  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(rings(page, 1800, 0)).toBeVisible();
  await page.getByRole("button", { name: "Back to today" }).click();
  await expect(rings(page, 200, 2150)).toBeVisible();
});
