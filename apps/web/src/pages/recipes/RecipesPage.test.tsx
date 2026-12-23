import type {
  Ingredient,
  MealEntry,
  Plan,
  RecipeDetail,
} from "@nutrigo/shared";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axeViolations } from "../../axe.ts";
import { usePath } from "../../router.ts";
import { summary } from "./fixtures.ts";
import { RecipesPage } from "./RecipesPage.tsx";

const BOWL = summary({
  id: 5,
  name: "Turkey rice bowl",
  mealTypes: ["lunch"],
  rating: 4,
  kcalPerServing: 232.5,
  proteinPerServing: 32,
  healthScore: 9,
  totalMin: 75,
  foods: [{ name: "Dinde", secondName: "turkey" }],
});
const PORRIDGE = summary({ id: 3, name: "Porridge", totalMin: null });

const DETAIL: RecipeDetail = {
  id: 5,
  name: "Turkey rice bowl",
  description: "Lean and quick.",
  mealTypes: ["lunch"],
  servings: 2,
  difficulty: "easy",
  prepMin: 10,
  cookMin: 65,
  rating: 4,
  notes: "Rest the turkey.",
  ingredients: [
    { ingredientId: 1, name: "Dinde", quantity: 200, unit: "g" },
    { ingredientId: 2, name: "Egg", quantity: 1, unit: "piece" },
  ],
  steps: [{ title: "Sear the turkey", body: "5 min a side" }],
  tools: [{ name: "Pan" }],
  photoPath: null,
  updatedAt: "2026-01-01T00:00:00.000Z",
  nutritionPerServing: {
    kcal: 232.5,
    carbs: 21.2,
    protein: 32.03,
    fat: 1.23,
    fibre: 0,
    sugars: 0.4,
    sodiumMg: 612.6,
  },
  healthScore: 9,
  totalMin: 75,
};
const food = (id: number, name: string, over: Partial<Ingredient>) =>
  ({
    id,
    name,
    category: "protein",
    kcal100g: 100,
    carbs100g: 0,
    protein100g: 20,
    fat100g: 1,
    defaultUnit: "g",
    source: "manual",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...over,
  }) as Ingredient;

type Call = { method: string; url: string; body: unknown };
let calls: Call[];
let answers: Record<string, unknown>;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  calls = [];
  answers = {
    "GET /api/recipes": [BOWL, PORRIDGE],
    "GET /api/recipes/5": DETAIL,
    "GET /api/ingredients": [
      // For a liquid, gramsPerUnit is the weight of 1 ml.
      food(1, "Dinde", { gramsPerUnit: 0.97 }),
      food(2, "Egg", { gramsPerUnit: 60 }),
    ],
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, url, body });
    const answer = answers[`${method} ${url}`];
    if (answer instanceof Response) return answer.clone();
    return answer === undefined && method === "GET"
      ? json({}, 404)
      : json(answer ?? {});
  });
  history.replaceState(null, "", "/recipes");
});
afterEach(() => vi.unstubAllGlobals());

/** The page as the router shows it. */
function Routed() {
  const id = /^\/recipes\/(\d+)$/.exec(usePath())?.[1];
  return (
    <RecipesPage
      id={id ? Number(id) : null}
      targets={{ kcal: 2000, carbs: 200, protein: 100, fat: 50 }}
    />
  );
}
async function open(path = "/recipes") {
  history.replaceState(null, "", path);
  const view = render(<Routed />);
  await card(/^Porridge\./);
  return view;
}
const card = (name: RegExp) => screen.findByRole("button", { name });
const names = () =>
  within(screen.getByRole("list", { name: "Recipes" }))
    .getAllByRole("listitem")
    .map((item) => /^(.*?)\. /.exec(item.textContent)![1]);
const sent = (method: string) => calls.filter((c) => c.method === method);
const panel = () => screen.findByRole("dialog", { name: "Turkey rice bowl" });
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

it("shows a loading state, then the recipes by name", async () => {
  render(<Routed />);
  expect(screen.getByText("Loading recipes…")).toBeTruthy();
  await card(/^Porridge\./);
  expect(names()).toEqual(["Porridge", "Turkey rice bowl"]);
  expect(
    screen.getByRole("button", {
      name: "Turkey rice bowl. 233 kcal and 32 g protein per serving, 1 h 15, health 9 of 10",
    }),
  ).toBeTruthy();
});

it("AC-4, AC-5: narrows the list by an ingredient and by meal, and clears", async () => {
  await open();
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "dinde" },
  });
  expect(names()).toEqual(["Turkey rice bowl"]);
  expect(screen.getByText("with Dinde")).toBeTruthy();
  click("Clear filters");
  click("Breakfast 1");
  expect(names()).toEqual(["Porridge"]);
});

it("offers to create what the search doesn’t find", async () => {
  await open();
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "pizza" },
  });
  expect(screen.getByText("No recipe matches “pizza”")).toBeTruthy();
  click("Create “pizza”");
  expect(location.pathname).toBe("/recipes/new");
});

it("AC-7: remembers the list view on this device", async () => {
  const { unmount } = await open();
  click("List");
  unmount();
  await open();
  expect(
    screen.getByRole("button", { name: "List" }).getAttribute("aria-pressed"),
  ).toBe("true");
});

it("sorts from the title of a column", async () => {
  await open();
  click("List");
  click("Health");
  expect(names()).toEqual(["Turkey rice bowl", "Porridge"]);
});

it("shows a photo instead of the drawing", async () => {
  answers["GET /api/recipes"] = [
    { ...BOWL, photoPath: "/photos/bowl.jpg" },
    PORRIDGE,
  ];
  const { container } = await open();
  expect(
    [...container.querySelectorAll("img")].map((i) => i.getAttribute("src")),
  ).toEqual(["/photos/bowl.jpg"]);
});

it("shows on the card when a recipe is planned", async () => {
  vi.setSystemTime("2026-10-23T12:00:00");
  const entry = {
    id: 1,
    isoWeek: "2026-W43",
    date: "2026-10-24",
    slot: "lunch",
    position: 0,
    recipeId: 5,
    ingredientId: null,
    recipeName: "Turkey rice bowl",
    servings: 2,
    kcalPerServing: 232.5,
    nutrition: { kcal: 232.5, carbs: 21, protein: 32, fat: 1 },
    category: null,
  } satisfies MealEntry;
  const none = { breakfast: [], lunch: [], snack: [], dinner: [] };
  answers["GET /api/plans/2026-W43"] = {
    isoWeek: "2026-W43",
    days: Array.from({ length: 7 }, (_, i) => ({
      date: `2026-10-${19 + i}`,
      slots: i === 5 ? { ...none, lunch: [entry] } : none,
      kcal: 0,
    })),
  } as unknown as Plan;
  await open();
  await card(/^Turkey rice bowl\..*planned Sat lunch$/);
  // In the green card and on the card.
  expect(screen.getAllByText("Sat lunch")).toHaveLength(2);
  vi.useRealTimers();
});

it("marks a favourite, alone or several at once", async () => {
  await open();
  click("Favourite Porridge");
  await waitFor(() =>
    expect(sent("PUT")[0]?.body).toEqual({ ids: [3], favourite: true }),
  );
  click("Select");
  click(/^Select all/);
  click("Favourite");
  await waitFor(() =>
    expect(sent("PUT")[1]?.body).toEqual({ ids: [3, 5], favourite: true }),
  );
});

it("opens a recipe over the library, moves to the next one and closes", async () => {
  await open();
  fireEvent.click(await card(/^Turkey rice bowl\./));
  expect(location.pathname).toBe("/recipes/5");
  const dialog = within(await panel());
  expect(dialog.getByText("2 / 2")).toBeTruthy();
  expect(dialog.getByText("Lean and quick.")).toBeTruthy();
  expect(dialog.getByText("Sear the turkey")).toBeTruthy();
  expect(dialog.getByText("Pan")).toBeTruthy();
  expect(dialog.getByText("Rest the turkey.")).toBeTruthy();
  expect(dialog.getByText("613 mg")).toBeTruthy();
  click("Next recipe");
  expect(location.pathname).toBe("/recipes/3");
  click("Close");
  await waitFor(() => expect(location.pathname).toBe("/recipes"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("AC-6: other servings change the quantities, not the nutrition per serving", async () => {
  await open("/recipes/5");
  const dialog = within(await panel());
  await waitFor(() => expect(dialog.getByText("200 g")).toBeTruthy());
  expect(dialog.queryByText(/≈/)).toBeNull();
  click("More servings");
  expect(dialog.getByText("300 g")).toBeTruthy();
  expect(dialog.getByText("1,5 pc")).toBeTruthy();
  // The ring still counts up; the facts don't.
  expect(dialog.getByText("613 mg")).toBeTruthy();
  click("Whole recipe");
  expect(dialog.getByText(/^1\s838 mg$/)).toBeTruthy();
});

it("counts the steps done", async () => {
  await open("/recipes/5");
  const dialog = within(await panel());
  fireEvent.click(dialog.getByRole("checkbox", { name: /Sear the turkey/ }));
  expect(dialog.getByText("1 of 1 done")).toBeTruthy();
  click("Start over");
  expect(dialog.getByText("0 of 1 done")).toBeTruthy();
});

it("US-5: a click on a star saves the rating and nothing else", async () => {
  await open("/recipes/5");
  await panel();
  fireEvent.click(screen.getByRole("radio", { name: "2 stars" }));
  await waitFor(() => expect(sent("PATCH")).toHaveLength(1));
  expect(sent("PATCH")[0]).toMatchObject({
    url: "/api/recipes/5",
    body: { rating: 2, name: "Turkey rice bowl", servings: 2 },
  });
});

it("Edit opens the editor", async () => {
  await open("/recipes/5");
  await panel();
  click("Edit recipe");
  expect(location.pathname).toBe("/recipes/5/edit");
});

it("Delete asks first, then closes the panel", async () => {
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  await open("/recipes/5");
  await panel();
  click("Delete");
  expect(confirm).toHaveBeenCalledWith("Delete Turkey rice bowl?");
  expect(sent("DELETE")).toHaveLength(0);
  confirm.mockReturnValue(true);
  click("Delete");
  await waitFor(() => expect(location.pathname).toBe("/recipes"));
  expect(sent("DELETE")[0]!.url).toBe("/api/recipes/5");
});

it("a failed delete keeps the recipe on screen and says so", async () => {
  vi.stubGlobal("confirm", () => true);
  answers["DELETE /api/recipes/5"] = json({}, 500);
  await open("/recipes/5");
  await panel();
  click("Delete");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Couldn’t save.",
  );
  expect(location.pathname).toBe("/recipes/5");
});

it("a recipe that doesn’t exist says so, over the library", async () => {
  await open("/recipes/999");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Couldn’t open this recipe",
  );
  expect(screen.queryByRole("button", { name: "Edit recipe" })).toBeNull();
});

it("tries again after a failed load", async () => {
  const recipes = answers["GET /api/recipes"];
  answers["GET /api/recipes"] = json({}, 500);
  render(<Routed />);
  await screen.findByRole("alert");
  answers["GET /api/recipes"] = recipes;
  click("Try again");
  await card(/^Porridge\./);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("has no axe violations: the library, the list and a recipe", async () => {
  const { container } = await open();
  expect(await axeViolations(container)).toEqual([]);
  click("List");
  fireEvent.click(await card(/^Turkey rice bowl\./));
  await panel();
  expect(await axeViolations(container)).toEqual([]);
});
