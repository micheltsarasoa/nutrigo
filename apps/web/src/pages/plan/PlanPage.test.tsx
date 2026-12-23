import {
  type MealEntry,
  type MealType,
  type Plan,
  type PlanChange,
  type Targets,
  isoWeekOf,
  type SuggestedMeal,
  weekDays,
} from "@nutrigo/shared";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { axeViolations } from "../../axe.ts";
import { usePath } from "../../router.ts";
import { CurrentPlan, PlanPage } from "./PlanPage.tsx";

// What App does: the week comes from the URL, so navigating re-renders the page.
function Routed() {
  const isoWeek = /\d{4}-W\d{2}/.exec(usePath())?.[0];
  return isoWeek ? <PlanPage isoWeek={isoWeek} /> : <CurrentPlan />;
}

// jsdom has no modal dialogs yet: see SettingsDialog.test.tsx.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

const SLOTS: MealType[] = ["breakfast", "lunch", "snack", "dinner"];
const recipes = [
  { id: 1, name: "Porridge", mealTypes: ["breakfast"], kcalPerServing: 300 },
  { id: 2, name: "Chicken curry", mealTypes: ["dinner"], kcalPerServing: 640 },
  {
    id: 3,
    name: "Dahl",
    mealTypes: ["lunch", "dinner"],
    kcalPerServing: 450,
    isVeggie: true,
  },
].map((r) => ({
  ...r,
  rating: null,
  photoPath: null,
  healthScore: 7,
  totalMin: null,
}));

const GOAL = { kcal: 2000, carbs: 200, protein: 100, fat: 50 };

// A small fake of the plan API: entries live in memory, so reading again after a change shows
// what the page just did. Today is Wed 2026-09-30, in 2026-W40.
function fakeApi(
  initial: Partial<MealEntry>[] = [],
  suggested: SuggestedMeal[] = [],
) {
  let nextId = 1;
  let entries: MealEntry[] = [];
  const add = (e: Partial<MealEntry>) => {
    const recipe = recipes.find((r) => r.id === e.recipeId)!;
    entries.push({
      position: entries.length,
      servings: 1,
      ingredientId: null,
      eatenAt: null,
      eatenServings: null,
      ...e,
      id: e.id ?? nextId++,
      isoWeek: isoWeekOf(e.date!),
      recipeName: recipe.name,
      kcalPerServing: recipe.kcalPerServing,
      nutrition: {
        kcal: recipe.kcalPerServing,
        carbs: 30,
        protein: 20,
        fat: 10,
      },
      category: null,
    } as MealEntry);
    return entries.at(-1)!.id;
  };
  initial.forEach(add);
  const changes: PlanChange[] = [];
  const planOf = (isoWeek: string): Plan => ({
    isoWeek,
    days: weekDays(isoWeek).map((date) => ({
      date,
      slots: Object.fromEntries(
        SLOTS.map((slot) => [
          slot,
          entries
            .filter((e) => e.date === date && e.slot === slot)
            .sort((a, b) => a.position - b.position),
        ]),
      ) as Plan["days"][number]["slots"],
    })),
  });
  const reply = (body: unknown, status = 200) =>
    Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(body),
    } as Response);
  let broken = false;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (url === "/api/plans/changes") {
        if (broken) return reply(null, 500);
        const change = JSON.parse(init!.body as string) as PlanChange;
        changes.push(change);
        const gone = [...change.remove, ...change.put.map((e) => e.id)];
        entries = entries.filter((e) => !gone.includes(e.id));
        const ids = change.put.map((e) => add(e as Partial<MealEntry>));
        return reply({ added: ids.filter((_, i) => !change.put[i]!.id) });
      }
      if (url.startsWith("/api/recipes")) return reply(recipes);
      if (url.startsWith("/api/ingredients")) return reply([]);
      if (url.startsWith("/api/shopping-lists")) return reply(null, 404);
      if (url.endsWith("/suggestions")) return reply(suggested);
      return reply(planOf(url.split("/").at(-1)!));
    }),
  );
  return { changes, breakSaves: () => (broken = true) };
}

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-30T12:00:00"));
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

const open = (targets: Targets | null = null, isoWeek = "2026-W40") =>
  render(<PlanPage isoWeek={isoWeek} targets={targets} />);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const findButton = (name: string | RegExp) =>
  screen.findByRole("button", { name });
const board = () => screen.findByRole("group", { name: "Meals for the week" });
/** The card of a planned meal; the drawer and the dialog list the same recipes. */
const card = async (name: string) =>
  within(await board()).findByRole("button", {
    name: new RegExp(`^${name},`),
  });
// jsdom never opens a popover, so its menu stays hidden.
const menuOf = (name: string) => {
  const menu = document.querySelector(`[role=menu][aria-label="${name}"]`)!;
  return (item: string) =>
    fireEvent.click(
      [...menu.querySelectorAll("button")].find((b) =>
        b.textContent!.startsWith(item),
      )!,
    );
};
beforeAll(() => {
  HTMLElement.prototype.hidePopover = function () {
    this.dispatchEvent(new Event("toggle"));
  };
});

const CURRY = {
  date: "2026-09-29",
  slot: "lunch",
  recipeId: 2,
  eatenAt: "x",
  eatenServings: 1,
} as const;

describe("PlanPage", () => {
  it("/plan redirects to the current week and highlights today", async () => {
    fakeApi();
    history.replaceState(null, "", "/plan");
    render(<Routed />);
    await waitFor(() => expect(location.pathname).toBe("/plan/2026-W40"));
    expect(await screen.findByText("28 Sep – 4 Oct 2026")).toBeTruthy();
    expect((await findButton(/^Today 30/)).getAttribute("aria-current")).toBe(
      "date",
    );
  });

  it("next and previous week change the URL and the label", async () => {
    fakeApi();
    history.replaceState(null, "", "/plan/2026-W40");
    render(<Routed />);
    await board();
    fireEvent.click(button("Next week"));
    expect(location.pathname).toBe("/plan/2026-W41");
    expect(await screen.findByText("5–11 Oct 2026")).toBeTruthy();
    fireEvent.click(button("Previous week"));
    expect(location.pathname).toBe("/plan/2026-W40");
  });

  it("adds a recipe to an empty slot; a past day counts as eaten; Undo takes it back", async () => {
    const { changes } = fakeApi();
    open();
    fireEvent.click(await findButton("Add lunch on Tue 29 Sep"));
    const dialog = within(
      await screen.findByRole("dialog", { name: "Add meal" }),
    );
    fireEvent.click(
      await dialog.findByRole("option", { name: /Chicken curry/ }),
    );
    fireEvent.click(dialog.getByRole("button", { name: "Add to Tue lunch" }));
    expect((await card("Chicken curry")).textContent).toContain("eaten");
    expect(changes[0]!.put).toMatchObject([
      { date: "2026-09-29", slot: "lunch", recipeId: 2, servings: 1 },
    ]);
    fireEvent.click(button("Undo"));
    await screen.findByText("Undone");
    expect(changes[1]).toEqual({ put: [], remove: [1] });
  });

  it("a day's header adds to that day, at the recipe's meal", async () => {
    const { changes } = fakeApi();
    open();
    fireEvent.click(await findButton("Fri 2: add a meal"));
    fireEvent.click(
      await within(screen.getByRole("dialog")).findByRole("option", {
        name: /Chicken curry/,
      }),
    );
    fireEvent.click(button("Add to Fri dinner"));
    await waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]!.put[0]).toMatchObject({
      date: "2026-10-02",
      slot: "dinner",
    });
    expect(changes[0]!.put[0]!.eatenAt).toBeUndefined();
  });

  it("a recipe with several meals goes to the first empty one", async () => {
    fakeApi([{ ...CURRY, date: "2026-10-02", slot: "lunch" }]);
    open();
    fireEvent.click(await findButton("Fri 2: add a meal"));
    fireEvent.click(
      await within(screen.getByRole("dialog")).findByRole("option", {
        name: /Dahl/,
      }),
    );
    expect(button("Add to Fri dinner")).toBeTruthy();
  });

  it("the drawer finds a recipe at each of its meals, and the veggie ones", async () => {
    fakeApi();
    open();
    await findButton(/^Porridge/);
    const drawer = within(
      screen.getByRole("complementary", {
        name: "Recipe drawer",
        hidden: true,
      }),
    );
    const names = () =>
      drawer
        .getAllByRole("button", { name: /with options/, hidden: true })
        .map((add) => add.getAttribute("aria-label"));
    const filter = (name: string) =>
      fireEvent.click(drawer.getByRole("button", { name, hidden: true }));
    filter("Dinner");
    expect(names()).toEqual([
      "Add Dahl with options",
      "Add Chicken curry with options",
    ]);
    filter("Veggie");
    expect(names()).toEqual(["Add Dahl with options"]);
  });

  it("a recipe of the drawer goes to the slot picked next", async () => {
    const { changes } = fakeApi();
    open();
    await board();
    fireEvent.click(await findButton(/^Porridge/));
    fireEvent.click(button("Place Porridge in lunch on Fri 2 Oct"));
    await waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]!.put[0]).toMatchObject({
      date: "2026-10-02",
      slot: "lunch",
      recipeId: 1,
    });
    expect(screen.queryByText("Place here")).toBeNull();
  });

  it("edits the servings, the day and the recipe", async () => {
    const { changes } = fakeApi([
      { ...CURRY, date: "2026-10-01", eatenAt: null, eatenServings: null },
    ]);
    open();
    fireEvent.click(await card("Chicken curry"));
    const dialog = within(screen.getByRole("dialog", { name: "Edit meal" }));
    fireEvent.click(await dialog.findByRole("option", { name: /Porridge/ }));
    fireEvent.click(dialog.getByRole("button", { name: "More" }));
    fireEvent.click(dialog.getByRole("radio", { name: /Fri 2/ }));
    fireEvent.click(dialog.getByRole("button", { name: "Save changes" }));
    await screen.findByText(/· 1.5 serv\./);
    expect(changes[0]!.put).toMatchObject([
      { id: 1, date: "2026-10-02", recipeId: 1, servings: 1.5 },
    ]);
  });

  it("the card's menu moves, repeats and marks a meal", async () => {
    const { changes } = fakeApi([CURRY]);
    open();
    await card("Chicken curry");
    const items = menuOf("Chicken curry");
    items("Mark as planned");
    await waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]!.put[0]).toMatchObject({ id: 1, eatenAt: null });

    items("Cook once, eat twice");
    await waitFor(() => expect(changes).toHaveLength(2));
    expect(changes[1]!.put[0]).toMatchObject({
      date: "2026-09-30",
      slot: "lunch",
      eatenAt: null,
    });
  });

  it("the card's menu opens the days, then the meals", async () => {
    const { changes } = fakeApi([CURRY]);
    open();
    await card("Chicken curry");
    menuOf("Chicken curry")("Move to…");
    menuOf("Move to which day?")("Friday 2");
    menuOf("Move to Fri 2 Oct")("Dinner");
    await waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]!.put[0]).toMatchObject({
      id: 1,
      date: "2026-10-02",
      slot: "dinner",
      eatenAt: null,
    });
  });

  it("Delete asks first, then the slot is empty again", async () => {
    const { changes } = fakeApi([CURRY]);
    open();
    fireEvent.keyDown(await card("Chicken curry"), { key: "Delete" });
    fireEvent.click(button("Keep"));
    expect(changes).toEqual([]);
    fireEvent.keyDown(await card("Chicken curry"), { key: "Delete" });
    fireEvent.click(button("Remove"));
    expect(await findButton("Add lunch on Tue 29 Sep")).toBeTruthy();
    expect(changes[0]).toEqual({ put: [], remove: [1] });
  });

  it("the day's menu duplicates and clears a day", async () => {
    const { changes } = fakeApi([CURRY]);
    open();
    await card("Chicken curry");
    menuOf("Tue 29 Sep 2026")("Duplicate day to…");
    menuOf("Duplicate Tue 29 Sep to")("Thursday 1");
    await waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]!.put).toMatchObject([
      { date: "2026-10-01", slot: "lunch", eatenAt: null },
    ]);
    menuOf("Tue 29 Sep 2026")("Clear day");
    await waitFor(() => expect(changes).toHaveLength(2));
    expect(changes[1]!.remove).toEqual([1]);
  });

  it("copies the last week: merge keeps what is here, replace removes it", async () => {
    const { changes } = fakeApi([
      CURRY,
      { date: "2026-10-06", slot: "breakfast", recipeId: 1 },
    ]);
    open(null, "2026-W41");
    await card("Porridge");
    const copy = () => menuOf("Copy into Week 41")("Copy last week here");
    copy();
    fireEvent.click(button("Cancel"));
    expect(changes).toEqual([]);
    copy();
    fireEvent.click(button("Copy meals"));
    expect(await card("Chicken curry")).toBeTruthy();
    expect(changes[0]).toMatchObject({
      put: [{ date: "2026-10-06", slot: "lunch" }],
      remove: [],
    });
    copy();
    fireEvent.click(screen.getByRole("radio", { name: /Replace/ }));
    fireEvent.click(button("Copy meals"));
    await waitFor(() => expect(changes).toHaveLength(2));
    expect(changes[1]!.remove).toHaveLength(2);
  });

  it("clears what is planned, after a question, and keeps what was eaten", async () => {
    const { changes } = fakeApi([
      CURRY,
      { date: "2026-10-01", slot: "breakfast", recipeId: 1 },
    ]);
    open();
    await card("Porridge");
    fireEvent.click(button("Clear week"));
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Clear week",
      }),
    );
    await waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]!.remove).toEqual([2]);
    expect(await card("Chicken curry")).toBeTruthy();
  });

  it("previews the suggestions on the board, to accept or skip", async () => {
    const gap = (slot: MealType) => ({
      date: "2026-10-02",
      slot,
      recipeId: 2,
      name: "Chicken curry",
      servings: 1,
      kcal: 640,
      protein: 20,
      aimKcal: 680,
    });
    const { changes } = fakeApi([], [gap("lunch"), gap("dinner")]);
    open(GOAL);
    fireEvent.click(await findButton("Fill 2 gaps"));
    expect(screen.getByText("Fri 0 → 1280")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /^Skip/ })[0]!);
    fireEvent.click(button("Accept all"));
    await waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]!.put).toEqual([
      { date: "2026-10-02", slot: "dinner", recipeId: 2, servings: 1 },
    ]);
    await waitFor(() => expect(screen.queryByText("Accept all")).toBeNull());
  });

  it("the compact view keeps only the name and the bar, and is remembered", async () => {
    fakeApi([CURRY]);
    const { unmount } = open();
    const full = await card("Chicken curry");
    expect(full.querySelector("svg")).toBeTruthy();
    fireEvent.click(button("Compact"));
    expect((await card("Chicken curry")).querySelector("svg")).toBeNull();
    unmount();
    open();
    expect((await card("Chicken curry")).querySelector("svg")).toBeNull();
    expect(button("Compact").getAttribute("aria-pressed")).toBe("true");
  });

  it("shows an error with Try again when the plan can't load", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: false, status: 500 })),
    );
    open();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "load the meal plan",
    );
    fakeApi();
    fireEvent.click(button("Try again"));
    expect(await board()).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the dialog open with an error when a save fails", async () => {
    const { changes, breakSaves } = fakeApi([CURRY]);
    breakSaves();
    open();
    fireEvent.click(await card("Chicken curry"));
    fireEvent.click(button("More"));
    fireEvent.click(button("Save changes"));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Couldn’t save",
    );
    expect(screen.getByRole("dialog", { name: "Edit meal" })).toBeTruthy();
    expect(changes).toEqual([]);
  });

  it("has no axe violations", async () => {
    fakeApi([CURRY]);
    const { container } = open(GOAL);
    await card("Chicken curry");
    expect(await axeViolations(container)).toEqual([]);
  });
});
