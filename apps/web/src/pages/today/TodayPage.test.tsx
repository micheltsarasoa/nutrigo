import {
  type Ingredient,
  type MealEntry,
  MealType,
  type Targets,
  weekDays,
} from "@nutrigo/shared";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axeViolations } from "../../axe.ts";
import { Shell } from "../../shell/Shell.tsx";
import { TodayPage } from "./TodayPage.tsx";

// Today is Wed 2026-09-30 12:00, in 2026-W40.
const TODAY = "2026-09-30";
const WEEK = "2026-W40";
const TARGETS: Targets = { kcal: 2990, carbs: 325, protein: 75, fat: 44 };
// Per serving: breakfast 300, lunch 450, snack 200, dinner 1200 = 2150 kcal.
const recipes = {
  1: { name: "Porridge", kcal: 300 },
  2: { name: "Chicken curry", kcal: 450 },
  3: { name: "Apple", kcal: 200 },
  4: { name: "Lasagne", kcal: 1200 },
  5: { name: "Feast", kcal: 1800 },
};
const macrosOf = (kcal: number) => ({
  kcal,
  carbs: kcal / 10,
  protein: kcal / 20,
  fat: kcal / 40,
});

const summaries = Object.entries(recipes).map(([id, { name, kcal }]) => ({
  id: Number(id),
  name,
  mealTypes: ["lunch"],
  rating: null,
  photoPath: null,
  kcalPerServing: kcal,
  healthScore: 5,
  totalMin: null,
}));

type Call = { method: string; url: string; body: unknown };

// A fake plan API that keeps the changes, so a reload shows what the page just did.
function fakeApi() {
  const slots: [MealType, number][] = [
    ["breakfast", 1],
    ["lunch", 2],
    ["snack", 3],
    ["dinner", 4],
  ];
  const entries: MealEntry[] = slots.map(([slot, recipeId], i) => ({
    id: i + 1,
    isoWeek: WEEK,
    date: TODAY,
    slot,
    position: 0,
    recipeId,
    servings: 1,
    recipeName: recipes[recipeId as 1].name,
    kcalPerServing: recipes[recipeId as 1].kcal,
    nutrition: macrosOf(recipes[recipeId as 1].kcal),
    category: null,
    eatenServings: null,
    eatenAt: null,
  }));
  // Tuesday was fully eaten: 1800 kcal.
  entries.push({
    ...entries[0]!,
    id: 9,
    date: "2026-09-29",
    recipeId: 5,
    recipeName: "Feast",
    kcalPerServing: 1800,
    nutrition: macrosOf(1800),
    eatenServings: 1,
    eatenAt: "2026-09-29T18:00:00Z",
  });
  const calls: Call[] = [];
  const frequent: MealEntry[] = [];
  const foods: Ingredient[] = [];
  const reply = (body: unknown, status = 200) =>
    Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(body),
    });
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(init.body as string) : undefined;
      calls.push({ method, url, body });
      if (url.startsWith("/api/plans/frequent")) return reply(frequent);
      if (url === "/api/ingredients") return reply(foods);
      if (url === "/api/recipes") return reply(summaries);
      if (method === "GET") {
        const isoWeek = url.split("/")[3]!;
        return reply({
          isoWeek,
          days: weekDays(isoWeek).map((date) => ({
            date,
            slots: Object.fromEntries(
              MealType.options.map((s) => [
                s,
                entries.filter((e) => e.date === date && e.slot === s),
              ]),
            ),
          })),
        });
      }
      const id = Number(url.split("/")[5]);
      const e = entries.find((x) => x.id === id);
      if (url.includes("/days/")) {
        const date = url.split("/")[5];
        const others = entries.filter((x) => x.date !== date);
        entries.splice(0, entries.length, ...others, ...body);
        return reply({});
      }
      if (!e) return reply({}); // an added entry or a copied meal
      if (method === "PATCH") return reply(Object.assign(e, body));
      if (method === "DELETE" && !url.endsWith("/eaten")) {
        entries.splice(entries.indexOf(e), 1);
        return reply({});
      }
      if (method === "POST") {
        e.eatenServings = body?.servings ?? e.servings;
        e.eatenAt = "2026-09-30T12:00:00Z";
      } else {
        e.eatenServings = null;
        e.eatenAt = null;
      }
      return reply(e);
    }),
  );
  return { calls, entries, frequent, foods };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-30T12:00:00"));
  HTMLElement.prototype.hidePopover = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const show = (targets: Targets | null = TARGETS) =>
  render(<TodayPage targets={targets} />);
const loaded = () => screen.findByRole("heading", { name: "Food diary" });
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const hero = () =>
  within(screen.getByRole("region", { name: /pace|goal|logged|eaten|over/ }));

describe("TodayPage", () => {
  it("AC-1: shows 0 eaten of 2990, 2150 planned and the four meals", async () => {
    fakeApi();
    show();
    await loaded();
    expect(
      screen.getByRole("img", {
        name: "0 kcal eaten and 2150 planned, goal 2990",
      }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Breakfast", "Lunch Next meal", "Snacks", "Dinner"]);
  });

  it("AC-2 and AC-4: one click eats the planned amount, another takes it back", async () => {
    const { calls } = fakeApi();
    show();
    await loaded();
    click("Mark eaten: Porridge");
    await screen.findByRole("button", { name: "Mark Porridge not eaten" });
    expect(
      screen.getByRole("img", {
        name: "300 kcal eaten and 1850 planned, goal 2990",
      }),
    ).toBeTruthy();
    expect(calls).toContainEqual({
      method: "POST",
      url: `/api/plans/${WEEK}/entries/1/eaten`,
      body: undefined,
    });
    click("Mark Porridge not eaten");
    await screen.findByRole("button", { name: "Mark eaten: Porridge" });
    expect(calls.some((c) => c.method === "DELETE")).toBe(true);
  });

  it("marks a whole meal eaten", async () => {
    const { entries, calls } = fakeApi();
    entries.push({ ...entries[1]!, id: 5, position: 1 });
    show();
    await loaded();
    click("Mark all 2 eaten");
    await waitFor(() =>
      expect(
        calls.filter((c) => c.method === "POST").map((c) => c.url),
      ).toEqual([
        `/api/plans/${WEEK}/entries/2/eaten`,
        `/api/plans/${WEEK}/entries/5/eaten`,
      ]),
    );
  });

  it("AC-5: over the goal, says by how much", async () => {
    fakeApi();
    show({ ...TARGETS, kcal: 100 });
    await loaded();
    click("Mark eaten: Porridge");
    expect(await screen.findByText("200 kcal over your goal")).toBeTruthy();
    expect(screen.getByText("+200")).toBeTruthy();
  });

  it("AC-6: without targets, shows totals, no rings and a link to set them", async () => {
    fakeApi();
    show(null);
    await loaded();
    expect(
      hero().getByRole("link", { name: "Set targets" }).getAttribute("href"),
    ).toBe("/targets");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("AC-8: the week chart tells eaten from planned, and opens a day", async () => {
    fakeApi();
    show();
    await loaded();
    const chart = within(screen.getByRole("region", { name: "This week" }));
    expect(chart.getByText("Avg 900 kcal/day · 0/2 on target")).toBeTruthy();
    chart.getByRole("button", { name: "Mon 28 Sep 2026: nothing logged" });
    chart.getByRole("button", { name: "Wed 30 Sep 2026: 2150 kcal planned" });
    fireEvent.click(
      chart.getByRole("button", { name: "Tue 29 Sep 2026: 1800 kcal eaten" }),
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Yesterday Tue 29 Sep 2026",
    );
    expect(screen.getByText("Closed at 1800 kcal, 60% of goal")).toBeTruthy();
    click("Back to today");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Today",
    );
  });

  it("AC-11: the next meal follows the time of day and what is eaten", async () => {
    fakeApi();
    show();
    await loaded();
    click("Mark eaten: Chicken curry");
    expect(
      await screen.findByRole("heading", { name: "Snacks Next meal" }),
    ).toBeTruthy();
  });

  it("a day to come can't be marked eaten", async () => {
    const { entries } = fakeApi();
    entries[0]!.date = "2026-10-01";
    show();
    await loaded();
    click("Next day");
    expect(
      screen
        .getByRole("button", { name: "Mark eaten: Porridge" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("pointing at a meal shows its share in the rings", async () => {
    fakeApi();
    show();
    await loaded();
    fireEvent.mouseEnter(screen.getByRole("region", { name: "Dinner" }));
    expect(screen.getByText("kcal · 40% of goal")).toBeTruthy();
  });

  it("copies a meal of the day before, from three places", async () => {
    const { calls, entries } = fakeApi();
    entries.splice(0, 1); // no breakfast today
    show();
    await loaded();
    const copied = {
      method: "POST",
      url: `/api/plans/${WEEK}/copy-meal`,
      body: { from: "2026-09-29", date: TODAY, slot: "breakfast" },
    };
    const copies = () => calls.filter((c) => c.url.endsWith("/copy-meal"));
    click("Copy yesterday’s · 1 item, 1800 kcal");
    await waitFor(() => expect(copies()).toEqual([copied]));
    await waitFor(() => click(/^Repeat yesterday’s breakfast/));
    await waitFor(() => expect(copies()).toEqual([copied, copied]));
    expect(
      screen
        .getByRole("button", { name: /^Copy yesterday’s lunch/ })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("on a Monday, the day before comes from the week before", async () => {
    const { entries } = fakeApi();
    entries.push({
      ...entries[0]!,
      id: 20,
      date: "2026-09-27",
      isoWeek: "2026-W39",
    });
    show();
    await loaded();
    click("Mon 28 Sep 2026: nothing logged");
    expect(
      await screen.findByRole("button", {
        name: "Copy Sunday’s · 1 item, 300 kcal",
      }),
    ).toBeTruthy();
  });

  it("adds a frequent food as it was last eaten, to the meal of this hour", async () => {
    const { calls, entries, frequent } = fakeApi();
    frequent.push({ ...entries[4]!, servings: 1, eatenServings: 1.5 });
    show();
    await loaded();
    fireEvent.click(await screen.findByTitle("Add Feast to Lunch"));
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "POST",
        url: `/api/plans/${WEEK}/entries`,
        body: {
          date: TODAY,
          slot: "lunch",
          logged: true,
          recipeId: 5,
          servings: 1.5,
        },
      }),
    );
  });

  it("follows the advice: adds the food that closes the gap", async () => {
    const { calls, foods } = fakeApi();
    foods.push({
      id: 7,
      name: "Skyr",
      category: "dairy",
      kcal100g: 63,
      carbs100g: 4,
      protein100g: 11,
      fat100g: 0.2,
      source: "manual",
      defaultUnit: "g",
      updatedAt: "x",
    });
    // 107.5 g of protein are planned.
    show({ ...TARGETS, protein: 124 });
    await loaded();
    fireEvent.click(
      await screen.findByRole("button", { name: "Add to Lunch" }),
    );
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "POST",
        url: `/api/plans/${WEEK}/entries`,
        body: {
          date: TODAY,
          slot: "lunch",
          logged: true,
          ingredientId: 7,
          quantity: 150,
        },
      }),
    );
  });

  it("follows the advice: makes the largest planned meal smaller", async () => {
    const { calls } = fakeApi();
    show({ ...TARGETS, kcal: 1600 });
    await loaded();
    click("Use 0.5 serv.");
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "PATCH",
        url: `/api/plans/${WEEK}/entries/4`,
        body: { servings: 0.5 },
      }),
    );
  });

  const message = () => screen.getByRole("status").textContent;
  const undo = () => click("Undo");

  it("deletes after a confirmation, and Undo puts the day back", async () => {
    const { calls } = fakeApi();
    show();
    await loaded();
    click("Delete Porridge");
    click("Cancel");
    click("Delete Porridge");
    click("Remove");
    await waitFor(() =>
      expect(message()).toContain("Removed Porridge 1 serv. from Breakfast"),
    );
    await screen.findByText("No breakfast logged");
    undo();
    await screen.findByRole("button", { name: "Mark eaten: Porridge" });
    expect(message()).toBe("Undone");
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.url).toBe(`/api/plans/${WEEK}/days/${TODAY}`);
    expect(put.body).toHaveLength(4);
  });

  it("moves an entry to another meal", async () => {
    fakeApi();
    show();
    await loaded();
    const row = screen.getByRole("button", { name: /^Porridge, .* Edit$/ });
    // jsdom can't open a popover: find the items by their text.
    fireEvent.click(within(row.closest("li")!).getByText("Dinner"));
    await waitFor(() =>
      expect(message()).toContain("Moved Porridge to Dinner"),
    );
    expect(
      await within(screen.getByRole("region", { name: "Dinner" })).findByText(
        "2 items",
      ),
    ).toBeTruthy();
  });

  it("the meal menu marks all eaten and clears", async () => {
    fakeApi();
    show();
    await loaded();
    const lunch = within(
      screen.getByRole("region", { name: "Lunch Next meal" }),
    );
    const item = (name: string) => lunch.getByText(name).closest("button")!;
    expect(item("Copy yesterday’s lunch").disabled).toBe(true);
    fireEvent.click(item("Mark all eaten"));
    await waitFor(() =>
      expect(message()).toContain(
        "Marked Chicken curry 1 serv. as eaten · fridge updated",
      ),
    );
    await waitFor(() => expect(item("Clear lunch").disabled).toBe(false));
    fireEvent.click(item("Clear lunch"));
    await waitFor(() => expect(message()).toContain("Cleared Lunch · 1 item"));
    await screen.findByText("No lunch logged");
  });

  it("adds a food from the dialog: search, quantity, meal and the effect on the day", async () => {
    const { calls } = fakeApi();
    show();
    await loaded();
    click("Add food to Dinner");
    const dialog = within(screen.getByRole("dialog", { name: "Add food" }));
    const search = dialog.getByRole("combobox");
    await dialog.findByRole("option", { name: /Feast/ });
    fireEvent.change(search, { target: { value: "curr" } });
    expect(dialog.getAllByRole("option")).toHaveLength(1);
    fireEvent.keyDown(search, { key: "Enter" });
    fireEvent.click(dialog.getByRole("button", { name: "More" }));
    expect(dialog.getByText(/after saving/).textContent).toBe(
      "Day after saving: 675 / 2990 kcal · 2315 left",
    );
    fireEvent.change(dialog.getByRole("spinbutton"), {
      target: { value: "1.3" },
    });
    const save = dialog.getByRole<HTMLButtonElement>("button", {
      name: "Add to Dinner",
    });
    expect(save.disabled).toBe(true);
    dialog.getByText("Enter 0.5 to 20 servings, by halves.");
    fireEvent.click(dialog.getByRole("button", { name: "2 serv." }));
    fireEvent.click(dialog.getByRole("radio", { name: "Snacks" }));
    fireEvent.click(dialog.getByRole("button", { name: "Add to Snacks" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(calls).toContainEqual({
      method: "POST",
      url: `/api/plans/${WEEK}/entries`,
      body: {
        date: TODAY,
        slot: "snack",
        logged: true,
        recipeId: 2,
        servings: 2,
      },
    });
    expect(message()).toContain("Added Chicken curry 2 serv. to Snacks");
  });

  it("edits the quantity and the meal of an entry", async () => {
    const { calls } = fakeApi();
    show();
    await loaded();
    const change = () => calls.filter((c) => c.method !== "GET");
    click("Edit Porridge");
    click("Save changes");
    await waitFor(() => expect(message()).toBe("No changes to save"));
    expect(change()).toEqual([]);
    click("Edit Porridge");
    click("Less");
    fireEvent.click(screen.getByRole("radio", { name: "Lunch" }));
    click("Save changes");
    const url = `/api/plans/${WEEK}/entries/1`;
    await waitFor(() =>
      expect(change()).toEqual([
        { method: "PATCH", url, body: { servings: 0.5 } },
        { method: "PATCH", url, body: { slot: "lunch" } },
      ]),
    );
  });

  it("the palette adds “feast 1.5 dinner” in one go", async () => {
    const { calls } = fakeApi();
    render(
      <Shell current="/" targets={TARGETS} onSettings={vi.fn()}>
        <TodayPage targets={TARGETS} />
      </Shell>,
    );
    await loaded();
    fireEvent.keyDown(document.body, { key: "/" });
    const search = screen.getByRole("combobox");
    fireEvent.change(search, { target: { value: "feast 1.5 dinner" } });
    screen.getByRole("option", { name: /Add Feast 1.5 serv. to Dinner/ });
    fireEvent.keyDown(search, { key: "Enter" });
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: "POST",
        url: `/api/plans/${WEEK}/entries`,
        body: {
          date: TODAY,
          slot: "dinner",
          logged: true,
          recipeId: 5,
          servings: 1.5,
        },
      }),
    );
  });

  it("a palette opened too early shows the foods when they arrive", async () => {
    fakeApi();
    render(
      <Shell current="/" targets={TARGETS} onSettings={vi.fn()}>
        <TodayPage targets={TARGETS} />
      </Shell>,
    );
    fireEvent.keyDown(document.body, { key: "/" });
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "feast" },
    });
    expect(screen.queryByRole("option", { name: /Feast/ })).toBeNull();
    expect(await screen.findByRole("option", { name: /Feast/ })).toBeTruthy();
  });

  it("shows an error with Retry when loading fails", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve({ ok: false, status: 500 }));
    show();
    expect(await screen.findByRole("alert")).toBeTruthy();
    fakeApi();
    click("Retry");
    await loaded();
  });

  it("shows an alert and keeps the meal planned when saving fails", async () => {
    fakeApi();
    show();
    await loaded();
    const api = fetch;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      init?.method
        ? Promise.resolve({ ok: false, status: 500 })
        : api(url, init),
    );
    click("Mark eaten: Porridge");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Mark eaten: Porridge" }),
    ).toBeTruthy();
  });

  it("has no axe violations", async () => {
    fakeApi();
    const { container } = show();
    await loaded();
    expect(await axeViolations(container)).toEqual([]);
  });
});
