import type { FridgeFood, FridgeWeek, StockChange } from "@nutrigo/shared";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { axeViolations } from "../../axe.ts";
import { LocaleProvider } from "../../locale.tsx";
import { FridgePage } from "./FridgePage.tsx";

const food = (id: number, name: string, more: Partial<FridgeFood> = {}) =>
  ({
    id,
    name,
    category: "dairy",
    source: "manual",
    kcal100g: 1,
    carbs100g: 0,
    protein100g: 0,
    fat100g: 0,
    defaultUnit: "g",
    archivedAt: null,
    updatedAt: "x",
    ...more,
  }) satisfies FridgeFood;

let server: FridgeWeek;
let changes: StockChange[];
let isDown: boolean;

beforeEach(() => {
  // jsdom has no dialog.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  server = {
    foods: [
      food(1, "Skyr"),
      food(2, "Riz", { category: "grains" }),
      food(3, "Vieux fromage", { archivedAt: "x" }),
    ],
    stock: [
      { ingredientId: 1, place: "fridge", grams: 450.4, useBy: "2026-10-28" },
      { ingredientId: 3, place: "fridge", grams: 10, useBy: null },
    ],
    meals: [
      {
        id: 5,
        date: "2026-10-24",
        slot: "lunch",
        servings: 80,
        isEaten: false,
        recipe: null,
        foods: [{ ingredientId: 2, grams: 80 }],
      },
    ],
  };
  changes = [];
  isDown = false;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (isDown) throw new TypeError("offline");
    if (url === "/api/fridge/stock") {
      const change = JSON.parse(init!.body as string) as StockChange;
      changes.push(change);
      const others = server.stock.filter(
        (item) => !change.ingredientIds.includes(item.ingredientId),
      );
      server = { ...server, stock: [...others, ...change.stock] };
      return new Response(null, { status: 204 });
    }
    expect(url).toBe("/api/fridge/2026-W43");
    return Response.json(server);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

const show = () =>
  render(
    <LocaleProvider value="fr-FR">
      <FridgePage isoWeek="2026-W43" />
    </LocaleProvider>,
  );
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const field = (name: string) => screen.getByRole("textbox", { name });

it("saves a food added to the stock, and Undo saves what was there", async () => {
  const { container } = show();
  fireEvent.click(await button(/^Add to stock/));
  const dialog = await screen.findByRole("dialog", { name: "Add to stock" });
  // Hidden: it is in the table, but not offered.
  expect(within(dialog).queryByText("Vieux fromage")).toBeNull();
  fireEvent.click(within(dialog).getByRole("button", { name: /^Riz/ }));
  fireEvent.change(field("Amount"), { target: { value: "0,5" } });
  screen.getByText("<1 g in stock · 80 g needed · 80 g to buy · no price");
  fireEvent.change(field("Amount"), { target: { value: "500" } });
  expect(await axeViolations(container)).toEqual([]);
  const form = within(screen.getByRole("dialog", { name: "Riz" }));
  fireEvent.click(form.getByRole("button", { name: "Add to stock" }));

  await button(/^Edit Riz/);
  const added = { ingredientId: 2, place: "pantry", grams: 500, useBy: null };
  expect(changes).toEqual([{ ingredientIds: [2], stock: [added] }]);
  fireEvent.click(await button("Undo"));
  await vi.waitFor(() => expect(changes).toHaveLength(2));
  expect(changes[1]).toEqual({ ingredientIds: [2], stock: [] });
});

it("keeps the exact amount of a field that was not touched", async () => {
  show();
  fireEvent.click(await button(/^Edit Skyr/));
  expect(field("Amount in Fridge")).toHaveProperty("value", "450");
  fireEvent.change(field("Amount in Freezer"), { target: { value: "200" } });
  fireEvent.click(await button("Save changes"));
  await vi.waitFor(() => expect(changes).toHaveLength(1));
  expect(changes[0]!.stock).toEqual([
    { ingredientId: 1, place: "fridge", grams: 450.4, useBy: "2026-10-28" },
    { ingredientId: 1, place: "freezer", grams: 200, useBy: null },
  ]);
});

it("refuses a wrong amount, and a date without an amount", async () => {
  show();
  fireEvent.click(await button(/^Edit Skyr/));
  const save = await button("Save changes");
  fireEvent.change(field("Amount in Fridge"), { target: { value: "-3" } });
  fireEvent.click(save);
  expect(screen.getByRole("alert").textContent).toBe("Enter a valid amount.");
  fireEvent.change(field("Amount in Fridge"), { target: { value: "0" } });
  fireEvent.click(save);
  expect(screen.getByRole("alert").textContent).toMatch(
    /^Fridge has a date but no amount/,
  );
  expect(changes).toEqual([]);
});

it("keeps the window open when the save fails", async () => {
  show();
  fireEvent.click(await button(/^Edit Skyr/));
  isDown = true;
  fireEvent.click(await button("Remove"));
  await screen.findByText(/^Couldn’t save/);
  expect(field("Amount in Fridge")).toHaveProperty("value", "450");
});

it("opens on the amount of the food Ingredients asked for, once", async () => {
  history.replaceState(null, "", "/fridge/2026-W43?add=2");
  show();
  await screen.findByRole("dialog", { name: "Riz" });
  expect(field("Amount")).toHaveProperty("value", "");
  expect(location.href).toMatch(/\/fridge\/2026-W43$/);
});

it("reads the stock again when the page comes back to the front", async () => {
  show();
  await button(/^Edit Skyr/);
  // The phone added some rice.
  const rice = { ingredientId: 2, place: "pantry", grams: 500 } as const;
  server = { ...server, stock: [...server.stock, { ...rice, useBy: null }] };
  document.dispatchEvent(new Event("visibilitychange"));
  await button(/^Edit Riz/);
  // Without network, what was read stays.
  isDown = true;
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  await button(/^Edit Riz/);
});
