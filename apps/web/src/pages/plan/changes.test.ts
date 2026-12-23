import type { MealEntry } from "@nutrigo/shared";
import { expect, it } from "vitest";
import { copyOf, eatenOn, placed, undoOf, updated } from "./changes.ts";

const TODAY = "2026-10-23";
const NOW = "2026-10-23T16:10:00.000Z";
const entry = (over: Partial<MealEntry>): MealEntry => ({
  id: 1,
  isoWeek: "2026-W43",
  date: TODAY,
  slot: "lunch",
  position: 0,
  recipeId: 1,
  ingredientId: null,
  recipeName: "Bowl",
  servings: 1,
  kcalPerServing: 500,
  nutrition: { kcal: 500, carbs: 50, protein: 25, fat: 10 },
  category: null,
  eatenAt: null,
  eatenServings: null,
  ...over,
});
const clock = { today: TODAY, now: NOW };

it("a past day is eaten, a day to come is planned, today stays as it was", () => {
  const eaten = entry({ eatenAt: "x", eatenServings: 2 });
  expect(eatenOn("2026-10-22", entry({}), clock)).toEqual({
    eatenAt: NOW,
    eatenServings: 1,
  });
  expect(eatenOn("2026-10-22", eaten, clock).eatenAt).toBe("x");
  expect(eatenOn(TODAY, eaten, clock).eatenAt).toBe("x");
  expect(eatenOn(TODAY, entry({}), clock).eatenAt).toBeNull();
  expect(eatenOn("2026-10-24", eaten, clock)).toEqual({
    eatenAt: null,
    eatenServings: null,
  });
});

it("copies what was eaten, without id: today's copy is planned", () => {
  const eaten = entry({ eatenAt: "x", eatenServings: 2 });
  expect(copyOf(eaten, { date: TODAY, slot: "dinner" }, clock)).toEqual({
    date: TODAY,
    slot: "dinner",
    recipeId: 1,
    ingredientId: null,
    servings: 2,
    eatenAt: null,
    eatenServings: null,
  });
  expect(
    copyOf(eaten, { date: "2026-10-20", slot: "lunch" }, clock),
  ).toMatchObject({ eatenAt: NOW, eatenServings: 2 });
});

it("numbers a meal again around the entry placed in it, and sends only what changed", () => {
  const meal = [
    entry({ id: 1, position: 0 }),
    entry({ id: 2, position: 1 }),
    entry({ id: 3, position: 2 }),
  ];
  const order = (rows: { id?: number; position?: number }[]) =>
    rows.map((row) => [row.id, row.position]);
  // The last one before the second one: the first one doesn't change.
  expect(order(placed(meal, meal[2]!, 2))).toEqual([
    [3, 1],
    [2, 2],
  ]);
  // At the end.
  expect(order(placed(meal, meal[0]!, null))).toEqual([
    [2, 0],
    [3, 1],
    [1, 2],
  ]);
  // A new one in front, and one that goes back where it is.
  const added = { ...meal[0]!, id: undefined };
  expect(order(placed(meal, added, 1))).toEqual([
    [undefined, 0],
    [1, 1],
    [2, 2],
    [3, 3],
  ]);
  expect(placed(meal, meal[1]!, 3)).toEqual([]);
});

it("changes the quantity eaten or planned, and the food", () => {
  const eaten = entry({ eatenAt: "x", eatenServings: 1 });
  const same = { recipeId: 1 };
  expect(updated(entry({}), same, 2)).toMatchObject({ servings: 2 });
  expect(updated(eaten, same, 2)).toMatchObject({
    servings: 1,
    eatenServings: 2,
  });
  expect(updated(eaten, { ingredientId: 7 }, 150)).toMatchObject({
    recipeId: null,
    ingredientId: 7,
    servings: 150,
    eatenServings: 150,
  });
});

it("undoes a change: what it changed or removed comes back, what it added goes", () => {
  const known = [entry({ id: 1 }), entry({ id: 2 }), entry({ id: 3 })];
  expect(
    undoOf(
      {
        put: [
          { ...known[0]!, servings: 4 },
          { ...known[0]!, id: undefined },
        ],
        remove: [2],
      },
      [9],
      known,
    ),
  ).toEqual({ put: [known[0], known[1]], remove: [9] });
});
