import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import { expectNoAxeViolations } from "./helpers.ts";

// While a menu slides in, Playwright scrolls the page to retry its click, and misses.
test.use({ contextOptions: { reducedMotion: "reduce" } });

// Runs on the desktop project, against its API server and SQLite file. The clock is
// fixed at Wed 2026-09-30, in 2026-W40 (SPEC-003 AC-1). Plan entries first: a recipe
// can't be deleted while it is planned (AC-12), and an ingredient while a recipe uses it.
test.beforeEach(async ({ page, request }) => {
  await page.clock.install({ time: new Date("2026-09-30T12:00:00") });
  await wipe(request);
});
test.afterEach(async ({ request }) => wipe(request));

async function wipe(request: APIRequestContext) {
  for (const week of ["2026-W40", "2026-W41"]) {
    const plan = await (await request.get(`/api/plans/${week}`)).json();
    for (const day of plan.days)
      for (const entry of Object.values<{ id: number }[]>(day.slots).flat())
        await request.delete(`/api/plans/${week}/entries/${entry.id}`);
  }
  for (const r of await (await request.get("/api/recipes")).json())
    await request.delete(`/api/recipes/${r.id}`);
  for (const i of await (await request.get("/api/ingredients")).json())
    await request.delete(`/api/ingredients/${i.id}`);
}

// Porridge: 389 kcal a serving. Chicken curry: 778 kcal a serving.
async function seed(request: APIRequestContext) {
  const oats = await (
    await request.post("/api/ingredients", {
      data: {
        name: "Oats",
        category: "grains",
        kcal100g: 389,
        carbs100g: 66,
        protein100g: 17,
        fat100g: 7,
        defaultUnit: "g",
      },
    })
  ).json();
  const recipe = async (name: string, mealType: string, quantity: number) =>
    (
      await (
        await request.post("/api/recipes", {
          data: {
            name,
            mealTypes: [mealType],
            servings: 2,
            ingredients: [{ ingredientId: oats.id, quantity, unit: "g" }],
            steps: [{ title: "Cook", body: "" }],
            tools: [],
          },
        })
      ).json()
    ).id as number;
  return {
    porridge: await recipe("Porridge", "breakfast", 200),
    curry: await recipe("Chicken curry", "dinner", 400),
  };
}

const plan = (
  request: APIRequestContext,
  week: string,
  data: { date: string; slot: string; recipeId: number; servings: number },
) => request.post(`/api/plans/${week}/entries`, { data });

const card = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Meals for the week" })
    .getByRole("button", { name: new RegExp(`^${name},`) });

test("SPEC-003 AC-1: /plan goes to the current week and highlights today", async ({
  page,
}) => {
  await page.goto("/plan");
  await expect(page).toHaveURL(/\/plan\/2026-W40$/);
  await expect(page.getByText("28 Sep – 4 Oct 2026")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Today 30/ })).toHaveAttribute(
    "aria-current",
    "date",
  );
  await expectNoAxeViolations(page);
});

test("SPEC-003 AC-2: next week changes the URL and the label", async ({
  page,
}) => {
  await page.goto("/plan/2026-W40");
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(page).toHaveURL(/\/plan\/2026-W41$/);
  await expect(page.getByText("5–11 Oct 2026")).toBeVisible();
});

const lunch = (recipeId: number, date = "2026-09-29") => ({
  date,
  slot: "lunch",
  recipeId,
  servings: 1,
});
const slot = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const lunchOf = async (request: APIRequestContext, day: number) => {
  const saved = await (await request.get("/api/plans/2026-W40")).json();
  return saved.days[day].slots.lunch as { recipeId: number; id: number }[];
};

test("SPEC-003 AC-3: adds a recipe to a slot, and Undo takes it back", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/plan/2026-W40");
  await slot(page, "Add lunch on Tue 29 Sep").click();
  await page.getByRole("option", { name: /Chicken curry/ }).click();
  await page.getByRole("button", { name: "Add to Tue lunch" }).click();
  await expect(card(page, "Chicken curry")).toContainText("778 kcal");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(slot(page, "Add lunch on Tue 29 Sep")).toBeVisible();
});

test("SPEC-003 AC-4, AC-5: edits the servings and the day in the dialog", async ({
  page,
  request,
}) => {
  const { curry } = await seed(request);
  await plan(request, "2026-W40", lunch(curry));
  await page.goto("/plan/2026-W40");
  await card(page, "Chicken curry").click();
  await expect(page.getByLabel("Quantity in servings")).toBeFocused();
  await page.keyboard.type("2");
  await page.getByText("Thu", { exact: false }).last().click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(card(page, "Chicken curry")).toContainText(
    `${new Intl.NumberFormat("fr-FR").format(1556)} kcal`,
  );
  await expect(slot(page, "Add lunch on Tue 29 Sep")).toBeVisible();
});

test("the menu of a meal moves it in two steps, with the keyboard", async ({
  page,
  request,
}) => {
  const { curry } = await seed(request);
  await plan(request, "2026-W40", lunch(curry));
  await page.goto("/plan/2026-W40");
  await page
    .getByRole("button", { name: "Actions for Chicken curry" })
    .press("Enter");
  await page.getByRole("menuitem", { name: "Move to…" }).press("Enter");
  await page.getByRole("menuitem", { name: /^Friday 2/ }).press("Enter");
  await page.getByRole("menuitem", { name: "Dinner" }).press("Enter");
  await expect(
    page.getByText("Moved Chicken curry to Fri dinner"),
  ).toBeVisible();
  await expect(slot(page, "Add more to dinner on Fri 2 Oct")).toBeAttached();
});

test("SPEC-003 AC-6: Delete asks first, then the slot is empty", async ({
  page,
  request,
}) => {
  const { curry } = await seed(request);
  await plan(request, "2026-W40", lunch(curry));
  await page.goto("/plan/2026-W40");
  await card(page, "Chicken curry").press("Delete");
  await expect(page.getByRole("button", { name: "Remove" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(slot(page, "Add lunch on Tue 29 Sep")).toBeFocused();
});

test("drags a meal above another one, copies it with Alt, and takes a recipe from the drawer", async ({
  page,
  request,
}) => {
  const { curry, porridge } = await seed(request);
  await plan(request, "2026-W40", lunch(curry));
  await plan(request, "2026-W40", lunch(porridge));
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.goto("/plan/2026-W40");
  await card(page, "Porridge").dragTo(card(page, "Chicken curry"), {
    targetPosition: { x: 20, y: 5 },
  });
  await expect(page.getByText("Reordered Porridge")).toBeVisible();
  expect((await lunchOf(request, 1)).map((e) => e.recipeId)).toEqual([
    porridge,
    curry,
  ]);

  await page.keyboard.down("Alt");
  await card(page, "Porridge").dragTo(slot(page, "Add lunch on Thu 1 Oct"));
  await page.keyboard.up("Alt");
  await expect(page.getByText("Copied Porridge to Thu lunch")).toBeVisible();

  await page
    .getByRole("complementary", { name: "Recipe drawer" })
    .getByRole("button", { name: /^Chicken curry/ })
    .dragTo(slot(page, "Add lunch on Fri 2 Oct"));
  await expect(
    page.getByText("Added Chicken curry to Fri lunch"),
  ).toBeVisible();
  expect(await lunchOf(request, 4)).toMatchObject([{ recipeId: curry }]);
});

test("places a recipe of the drawer with the keyboard", async ({
  page,
  request,
}) => {
  const { curry } = await seed(request);
  await page.goto("/plan/2026-W40");
  await page.getByRole("heading", { name: "Week board" }).waitFor();
  await page.keyboard.press("r");
  await page
    .getByRole("complementary", { name: "Recipe drawer" })
    .getByRole("button", { name: /^Chicken curry/ })
    .press("Enter");
  // The first empty slot from today on has the focus.
  await expect(
    slot(page, "Place Chicken curry in breakfast on Wed 30 Sep"),
  ).toBeFocused();
  await slot(page, "Place Chicken curry in lunch on Thu 1 Oct").press("Enter");
  await expect(card(page, "Chicken curry")).toBeVisible();
  expect(await lunchOf(request, 3)).toMatchObject([{ recipeId: curry }]);
});

test("SPEC-003 AC-7, AC-8: copies last week, merged or replaced", async ({
  page,
  request,
}) => {
  const { curry, porridge } = await seed(request);
  await plan(request, "2026-W40", lunch(curry));
  await plan(request, "2026-W41", lunch(porridge, "2026-10-06"));
  await page.goto("/plan/2026-W41");
  const openCopy = async () => {
    await page.getByRole("button", { name: "Copy week" }).click();
    await page.getByRole("menuitem", { name: /Copy last week here/ }).click();
  };
  await openCopy();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(card(page, "Chicken curry")).toHaveCount(0);
  await openCopy();
  await page.getByRole("button", { name: "Copy meals" }).click();
  await expect(card(page, "Chicken curry")).toBeVisible();
  await expect(card(page, "Porridge")).toBeVisible();
  await openCopy();
  await page.getByText("Remove the 2 meals here first").click();
  await page.getByRole("button", { name: "Copy meals" }).click();
  await expect(card(page, "Porridge")).toHaveCount(0);
});

test("clears the week after a question, and Undo brings it back", async ({
  page,
  request,
}) => {
  const { curry } = await seed(request);
  await plan(request, "2026-W40", lunch(curry));
  await page.goto("/plan/2026-W40");
  await page.getByRole("button", { name: "Clear week" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Clear week" })
    .click();
  await expect(card(page, "Chicken curry")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(card(page, "Chicken curry")).toBeVisible();
});

test("the palette opens the add dialog on a recipe", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/plan/2026-W40");
  await page.getByRole("heading", { name: "Week board" }).waitFor();
  await page.keyboard.press("Control+k");
  await page.keyboard.type("curry");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Add to Wed dinner" }).click();
  await expect(card(page, "Chicken curry")).toBeVisible();
});

test("SPEC-003 AC-9: a slot with 2 recipes stacks both cards, compact or not", async ({
  page,
  request,
}) => {
  const { curry, porridge } = await seed(request);
  for (const recipeId of [curry, porridge])
    await plan(request, "2026-W40", lunch(recipeId));
  await page.goto("/plan/2026-W40");
  const cards = page.getByRole("button", {
    name: /^(Chicken curry|Porridge),/,
  });
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Chicken curry");
  const { height } = (await cards.first().boundingBox())!;
  await page.getByRole("button", { name: "Compact" }).click();
  await page.reload();
  await expect(cards).toHaveCount(2);
  expect((await cards.first().boundingBox())!.height).toBeLessThan(height / 2);
  await expectNoAxeViolations(page);
});

test("SPEC-003 AC-11: the keyboard alone adds a meal to a slot", async ({
  page,
  request,
}) => {
  await seed(request);
  await page.goto("/plan/2026-W40");
  await slot(page, "Add lunch on Tue 29 Sep").press("Enter");
  await page.getByRole("option", { name: /Chicken curry/ }).waitFor();
  await page.keyboard.type("Chicken");
  await page.keyboard.press("Enter"); // picks it: the quantity has the focus
  await page.keyboard.press("Enter"); // saves
  await expect(card(page, "Chicken curry")).toBeVisible();
});
