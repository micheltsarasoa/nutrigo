import type { RecipeSummary } from "@nutrigo/shared";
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
import { summary } from "../recipes/fixtures.ts";
import { food } from "./fixtures.ts";
import { IngredientsPage } from "./IngredientsPage.tsx";

const OATS = food({
  secondName: "avoine",
  source: "ciqual",
  externalId: "9310",
});
const EGG = food({
  id: 2,
  name: "Egg",
  category: "protein",
  kcal100g: 140,
  carbs100g: 0.3,
  protein100g: 12.5,
  fat100g: 9.8,
  defaultUnit: "piece",
  gramsPerUnit: 50,
  priceCents: 240,
  pricePackQty: 6,
  pricePackUnit: "piece",
});
const WINE = food({
  id: 3,
  name: "Wine",
  category: "others",
  kcal100g: 85,
  carbs100g: 2.6,
  protein100g: 0.1,
  fat100g: 0,
});
const PORRIDGE: RecipeSummary = summary({
  id: 8,
  name: "Porridge",
  foods: [{ name: "Oats" }],
});

let answers: Record<string, unknown>;
let changes: unknown[];
beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  Element.prototype.scrollIntoView = () => {};
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  HTMLElement.prototype.hidePopover = () => {};
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  answers = {
    "/api/ingredients": [OATS, EGG, WINE],
    "/api/recipes": [PORRIDGE],
    "/api/ingredients/1/usage": [
      { id: 8, name: "Porridge", grams: 100, servings: 2 },
    ],
    "/api/ingredients/2/usage": [],
  };
  changes = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      changes.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify(OATS));
    }
    return url in answers
      ? new Response(JSON.stringify(answers[url]))
      : new Response("{}", { status: 404 });
  });
});
afterEach(() => vi.unstubAllGlobals());

/** The page as the router shows it. */
function Routed() {
  const id = /\d+/.exec(usePath())?.[0];
  return (
    <IngredientsPage
      id={id ? Number(id) : null}
      targets={{ kcal: 2000, carbs: 200, protein: 100, fat: 50 }}
    />
  );
}
async function open(path = "/ingredients") {
  history.replaceState(null, "", path);
  const view = render(<Routed />);
  await screen.findByRole("table");
  return view;
}
const rows = () => screen.getAllByRole("row").slice(1);
const names = () =>
  rows().map((row) => /^(Oats|Egg|Wine)/.exec(row.textContent!)?.[0]);
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const search = (value: string) =>
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } });

it("AC-11, AC-15: lists the ingredients by name, with the source of an imported one", async () => {
  await open();
  expect(names()).toEqual(["Egg", "Oats", "Wine"]);
  expect(rows()[1]!.textContent).toContain("CIQUAL");
  expect(rows()[0]!.textContent).toContain("1 pc = 50 g");
  expect(rows()[0]!.textContent).toMatch(/0,80\s€/); // for 100 g
  expect(
    screen.getByText("3 ingredients · 1 imported · 1 recipe"),
  ).toBeTruthy();
});

it("AC-12, AC-13: a search, a category and a filter narrow the table", async () => {
  await open();
  search("avoine");
  expect(names()).toEqual(["Oats"]);
  search("pizza");
  expect(screen.getByText("No ingredients match “pizza”")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Create “pizza”" })).toBeTruthy();
  fireEvent.click(screen.getAllByText("Clear filters")[0]!);
  click("Protein 1");
  expect(names()).toEqual(["Egg"]);
  click("All 3");
  click("Unused 2");
  expect(names()).toEqual(["Egg", "Wine"]);
});

it("AC-14: a column title sorts, then turns round", async () => {
  await open();
  click(/^Energy/);
  expect(names()).toEqual(["Oats", "Egg", "Wine"]);
  click(/^Energy/);
  expect(names()).toEqual(["Wine", "Egg", "Oats"]);
  expect(
    screen
      .getByRole("columnheader", { name: /^Energy/ })
      .getAttribute("aria-sort"),
  ).toBe("ascending");
});

it("remembers the row height and the hidden columns on this device", async () => {
  const { unmount } = await open();
  expect(screen.queryByRole("columnheader", { name: /^Sodium/ })).toBeNull();
  fireEvent.click(screen.getByText("Sodium (mg)"));
  click("Compact rows");
  unmount();
  await open();
  expect(screen.getByRole("columnheader", { name: /^Sodium/ })).toBeTruthy();
  expect(
    screen
      .getByRole("button", { name: "Compact rows" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
});

it("changes a number in the table, and Undo puts the old one back", async () => {
  await open();
  const cell = () => screen.getByText("370").closest("td")!;
  fireEvent.doubleClick(cell());
  const input = screen.getByRole("textbox", { name: "Energy of Oats" });
  fireEvent.change(input, { target: { value: "372,5" } });
  fireEvent.keyDown(input, { key: "Enter" });
  await screen.findByRole("button", { name: "Undo" });
  expect(changes).toEqual([{ kcal100g: 372.5 }]);
  click("Undo");
  await waitFor(() => expect(changes[1]).toEqual({ kcal100g: 370 }));

  fireEvent.keyDown(rows()[1]!, { key: "F2" });
  fireEvent.keyDown(screen.getByRole("textbox", { name: "Energy of Oats" }), {
    key: "Escape",
  });
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(changes).toHaveLength(2);
});

it("selects rows, a range or all, and says what can be done with them", async () => {
  await open();
  const box = (name: string) => screen.getByRole("checkbox", { name });
  fireEvent.click(box("Select Egg"));
  fireEvent.click(box("Select Wine"), { shiftKey: true });
  const bar = screen.getByRole("region", { name: "Selection" });
  expect(bar.textContent).toContain("3selected");
  expect(within(bar).getByRole("button", { name: /Compare 3/ })).toBeTruthy();
  expect(
    within(bar).getByRole("button", { name: "Delete 2 unused" }),
  ).toBeTruthy();
  fireEvent.click(box("Select every row shown"));
  expect(screen.queryByRole("region", { name: "Selection" })).toBeNull();
});

it("the arrows go from row to row, and up to the search; Enter opens", async () => {
  await open();
  rows()[0]!.focus();
  fireEvent.keyDown(rows()[0]!, { key: "ArrowDown" });
  expect(document.activeElement).toBe(rows()[1]);
  fireEvent.keyDown(rows()[1]!, { key: "Home" });
  fireEvent.keyDown(rows()[0]!, { key: "ArrowUp" });
  expect(document.activeElement).toBe(screen.getByRole("searchbox"));
  fireEvent.keyDown(rows()[1]!, { key: "Enter" });
  expect(await screen.findByRole("dialog", { name: "Oats" })).toBeTruthy();
});

it("the advice shows the kcal to check", async () => {
  await open();
  click("Review them");
  expect(names()).toEqual(["Wine"]);
});

it("opens an ingredient over the table, with its recipes, and moves to the next one", async () => {
  await open("/ingredients/1");
  const panel = await screen.findByRole("dialog", { name: "Oats" });
  await within(panel).findByText("Porridge");
  expect(panel.textContent).toContain("100 g in the recipe · 50 g a serving");
  expect(panel.textContent).toContain("185 kcal"); // 370 × 50 g
  expect(panel.textContent).toContain("Matches its macros");
  click("Next ingredient");
  await screen.findByRole("dialog", { name: "Wine" });
  expect(location.pathname).toBe("/ingredients/3");
});

it("shows the facts for one piece", async () => {
  await open("/ingredients/2");
  const panel = await screen.findByRole("dialog", { name: "Egg" });
  expect(panel.textContent).toContain("per 100 g");
  click("1 piece");
  expect(panel.textContent).toContain("70 kcal");
  expect(panel.textContent).toContain("so it can be deleted");
});

it("says so when the ingredient doesn’t exist", async () => {
  await open("/ingredients/99");
  expect(screen.getByRole("alert").textContent).toContain(
    "Couldn’t open this ingredient",
  );
});

it("invites to start when there is nothing, and tries again after a failed load", async () => {
  delete answers["/api/ingredients"];
  history.replaceState(null, "", "/ingredients");
  render(<Routed />);
  await screen.findByRole("alert");
  answers["/api/ingredients"] = [];
  click("Try again");
  await waitFor(() =>
    expect(screen.getByText("No ingredients yet")).toBeTruthy(),
  );
});

it("has no axe violations: the table and an ingredient", async () => {
  const { container } = await open();
  expect(await axeViolations(container)).toEqual([]);
  click(/^Oats: /);
  const panel = await screen.findByRole("dialog", { name: "Oats" });
  await within(panel).findByText("Porridge");
  expect(await axeViolations(container)).toEqual([]);
});
