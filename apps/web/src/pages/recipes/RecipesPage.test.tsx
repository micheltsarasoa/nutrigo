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
  plannedMeals: [],
  eatenCount: 0,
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
  const path = usePath();
  const id = /\d+/.exec(path)?.[0];
  return (
    <RecipesPage
      id={id ? Number(id) : null}
      isEditing={/new|edit/.test(path)}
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

it("Delete says what goes too, hides the recipe, and Undo brings it back", async () => {
  vi.setSystemTime("2026-10-23T12:00:00");
  const meal = { date: "2026-10-24", slot: "lunch" };
  answers["GET /api/recipes"] = [
    { ...BOWL, plannedMeals: [meal], eatenCount: 2 },
    PORRIDGE,
  ];
  const removed = { ...meal, position: 0, recipeId: 5, servings: 2 };
  answers["PUT /api/recipes/archived"] = { meals: [removed] };
  answers["POST /api/plans/changes"] = { added: [9] };
  await open("/recipes/5");
  await panel();
  click("Delete");
  const dialog = within(
    screen.getByRole("alertdialog", { name: "Delete “Turkey rice bowl”?" }),
  );
  expect(dialog.getByText("Used in 1 planned meal:")).toBeTruthy();
  expect(dialog.getByText(/2 meals already eaten stay/)).toBeTruthy();
  expect(document.activeElement?.textContent).toBe("Keep");
  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(location.pathname).toBe("/recipes"));
  expect(sent("PUT")[0]!.body).toEqual({ ids: [5], archived: true });
  await screen.findByText(/and 1 planned meal/);
  click("Undo");
  await screen.findByText("Undone");
  expect(sent("PUT")[1]!.body).toEqual({ ids: [5], archived: false });
  expect(sent("POST")[0]!.body).toEqual({ put: [removed], remove: [] });
  vi.useRealTimers();
});

it("a failed delete keeps the dialog open and says so", async () => {
  answers["PUT /api/recipes/archived"] = json({}, 500);
  await open("/recipes/5");
  await panel();
  click("Delete");
  const dialog = within(screen.getByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
  expect((await dialog.findByRole("alert")).textContent).toContain(
    "Couldn’t save.",
  );
  expect(location.pathname).toBe("/recipes/5");
});

it("Add to plan offers the first empty meal, and Undo takes it off", async () => {
  vi.setSystemTime("2026-10-23T12:00:00");
  const none = { breakfast: [], lunch: [], snack: [], dinner: [] };
  const weekFrom = (isoWeek: string, monday: number) => ({
    isoWeek,
    days: Array.from({ length: 7 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 9, monday + i)).toISOString().slice(0, 10),
      slots: none,
      kcal: 0,
    })),
  });
  answers["GET /api/plans/2026-W43"] = weekFrom("2026-W43", 19);
  answers["GET /api/plans/2026-W44"] = weekFrom("2026-W44", 26);
  answers["POST /api/plans/changes"] = { added: [9] };
  await open();
  await screen.findByText(/0 meals planned/);
  fireEvent.keyDown(await card(/^Turkey rice bowl\./), { key: "p" });
  const dialog = within(screen.getByRole("dialog", { name: "Add to plan" }));
  expect(dialog.getByRole("button", { name: "Add to Fri lunch" })).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "2 serv." }));
  await waitFor(() =>
    expect(
      dialog.getByRole<HTMLButtonElement>("button", { name: "Next week" })
        .disabled,
    ).toBe(false),
  );
  fireEvent.click(dialog.getByRole("button", { name: "Next week" }));
  fireEvent.click(dialog.getByRole("radio", { name: /Tue/ }));
  fireEvent.click(dialog.getByRole("button", { name: /^Add to Tue 27 Oct/ }));
  await screen.findByText(/to Tue 27 Oct lunch · 2 servings/);
  expect(sent("POST")[0]!.body).toMatchObject({
    put: [{ date: "2026-10-27", slot: "lunch", recipeId: 5, servings: 2 }],
  });
  click("Undo");
  await screen.findByText("Undone");
  expect(sent("POST")[1]!.body).toEqual({ put: [], remove: [9] });
  vi.useRealTimers();
});

it("duplicates a recipe, and Undo erases the copy", async () => {
  const name = "Turkey rice bowl (copy)";
  answers["POST /api/recipes"] = { ...DETAIL, id: 9, name };
  await open();
  fireEvent.keyDown(await card(/^Turkey rice bowl\./), { key: "d" });
  await screen.findByText(name);
  expect(sent("POST")[0]!.body).toMatchObject({ name, servings: 2 });
  click("Undo");
  await waitFor(() => expect(sent("DELETE")[0]!.url).toBe("/api/recipes/9"));
});

it("marks a recipe as cooked today, and Undo puts the last day back", async () => {
  answers["PUT /api/recipes/5/cooked"] = { before: "2026-10-01" };
  await open("/recipes/5");
  await panel();
  click("Mark cooked");
  await screen.findByRole("button", { name: "Undo" });
  click("Undo");
  await waitFor(() =>
    expect(sent("PUT")[1]!.body).toEqual({ date: "2026-10-01" }),
  );
});

it("the arrows go from card to card, and up to the search", async () => {
  await open();
  const first = await card(/^Porridge\./);
  first.focus();
  fireEvent.keyDown(first, { key: "ArrowRight" });
  expect(document.activeElement).toBe(await card(/^Turkey rice bowl\./));
  fireEvent.keyDown(first, { key: "ArrowUp" });
  expect(document.activeElement).toBe(screen.getByRole("searchbox"));
});

it("tells about a dish of the map, and lights up its card", async () => {
  await open();
  const dish = screen.getByRole("button", { name: /^Turkey rice bowl: / });
  fireEvent.focus(dish);
  const tip = screen.getByRole("tooltip", { hidden: true });
  expect(tip.textContent).toContain("55% of energy");
  const lit = (await card(/^Turkey rice bowl\./)).closest("li")!;
  expect(lit.className).toContain("isHl");
  fireEvent.blur(dish);
  expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
});

it("creates a recipe with its nutrition live, then opens it", async () => {
  answers["POST /api/recipes"] = { ...DETAIL, id: 5 };
  await open();
  click(/^New recipe/);
  expect(location.pathname).toBe("/recipes/new");
  const editor = within(screen.getByRole("dialog", { name: "New recipe" }));
  const type = (name: string, value: string) =>
    fireEvent.change(editor.getByRole("textbox", { name }), {
      target: { value },
    });
  fireEvent.click(editor.getByRole("button", { name: "Create recipe" }));
  expect(editor.getByRole("button", { name: "2 things to fix" })).toBeTruthy();
  expect(sent("POST")).toHaveLength(0);

  type("Name", "Bowl");
  const food = editor.getByRole("combobox", { name: "Ingredient 1" });
  fireEvent.focus(food);
  fireEvent.change(food, { target: { value: "egg" } });
  fireEvent.keyDown(food, { key: "Enter" });
  expect(
    editor.getByRole<HTMLInputElement>("textbox", { name: "Quantity of Egg" })
      .value,
  ).toBe("200");
  expect(editor.getByText("200 kcal in all")).toBeTruthy();
  fireEvent.click(editor.getByRole("checkbox", { name: "Lunch" }));
  fireEvent.click(editor.getByRole("checkbox", { name: /^Veggie/ }));
  fireEvent.click(editor.getByRole("radio", { name: "Soup" }));
  fireEvent.click(editor.getByRole("radio", { name: "Berry" }));
  fireEvent.click(editor.getByRole("button", { name: "Create recipe" }));
  await waitFor(() => expect(location.pathname).toBe("/recipes/5"));
  expect(sent("POST")[0]!.body).toMatchObject({
    name: "Bowl",
    mealTypes: ["dinner", "lunch"],
    isVeggie: true,
    drawing: "soup berry cream herb",
    ingredients: [{ ingredientId: 2, quantity: 200, unit: "g" }],
  });
  await screen.findByText(/^Created/);
});

it("edits over the panel, moves a step, and goes back to it", async () => {
  answers["GET /api/recipes/5"] = {
    ...DETAIL,
    steps: [
      { title: "Cook the rice", body: "" },
      { title: "Sear the turkey", body: "" },
    ],
  };
  answers["PATCH /api/recipes/5"] = DETAIL;
  await open("/recipes/5");
  await panel();
  click("Edit recipe");
  expect(location.pathname).toBe("/recipes/5/edit");
  const editor = within(screen.getByRole("dialog", { name: "Edit recipe" }));
  fireEvent.keyDown(editor.getByRole("button", { name: /^Move step 2/ }), {
    key: "ArrowUp",
  });
  fireEvent.click(editor.getByRole("button", { name: "Remove Dinde" }));
  fireEvent.keyDown(editor.getByRole("textbox", { name: "Name" }), {
    key: "Enter",
    ctrlKey: true,
  });
  await waitFor(() => expect(location.pathname).toBe("/recipes/5"));
  const { body } = sent("PATCH")[0]!;
  expect(body).toMatchObject({
    rating: DETAIL.rating,
    steps: [{ title: "Sear the turkey" }, { title: "Cook the rice" }],
  });
  expect((body as { ingredients: unknown[] }).ingredients).toHaveLength(
    DETAIL.ingredients.length - 1,
  );
  await panel();
});

it("asks before it discards changes", async () => {
  await open("/recipes/5/edit");
  const editor = within(
    await screen.findByRole("dialog", { name: "Edit recipe" }),
  );
  fireEvent.change(editor.getByRole("textbox", { name: "Name" }), {
    target: { value: "Bowl" },
  });
  fireEvent.click(editor.getByRole("button", { name: "Cancel" }));
  expect(editor.getByText("Discard your changes?")).toBeTruthy();
  fireEvent.click(editor.getByRole("button", { name: "Keep editing" }));
  fireEvent.click(editor.getByRole("button", { name: "Close" }));
  fireEvent.click(editor.getByRole("button", { name: "Discard" }));
  expect(location.pathname).toBe("/recipes/5");
  expect(sent("PATCH")).toHaveLength(0);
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
  click("Edit recipe");
  screen.getByRole("dialog", { name: "Edit recipe" });
  expect(await axeViolations(container)).toEqual([]);
});
