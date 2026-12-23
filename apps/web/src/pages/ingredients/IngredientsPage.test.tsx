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
/** The bodies of the PATCH requests. */
let changes: unknown[];
/** The other ones that save. */
let requests: { method: string; url: string; body: unknown }[];
/** Said by the server instead of saving. */
let refusal: string | null;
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
  requests = [];
  refusal = null;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (init?.method && refusal)
      return new Response(JSON.stringify({ error: { message: refusal } }), {
        status: 409,
      });
    if (init?.method === "PATCH") {
      changes.push(body);
      return new Response(JSON.stringify(OATS));
    }
    if (init?.method) {
      requests.push({ method: init.method, url, body });
      const answer = url.endsWith("/replace")
        ? { replacedCount: 1, before: [] }
        : { ...OATS, ...(body?.ingredient ?? body), id: 50 };
      return new Response(JSON.stringify(answer));
    }
    return url in answers
      ? new Response(JSON.stringify(answers[url]))
      : new Response("{}", { status: 404 });
  });
});
afterEach(() => vi.unstubAllGlobals());

/** The page as the router shows it. */
function Routed() {
  const path = usePath();
  const id = /\d+/.exec(path)?.[0];
  return (
    <IngredientsPage
      id={id ? Number(id) : null}
      dialog={
        path.endsWith("import")
          ? "import"
          : /new|edit/.test(path)
            ? "editor"
            : null
      }
      targets={{ kcal: 2000, carbs: 200, protein: 100, fat: 50 }}
    />
  );
}
async function open(path = "/ingredients") {
  history.replaceState(null, "", path);
  const view = render(<Routed />);
  await screen.findByRole("table", { name: /^Ingredients/ });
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
    // In the green card and in the table.
    expect(screen.getAllByText("No ingredients yet")).toHaveLength(2),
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

const type = (name: string | RegExp, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name }), {
    target: { value },
  });
const sent = (method: string) =>
  requests.filter((request) => request.method === method);

/** The Back button takes a moment. */
const isClosed = () =>
  waitFor(() => expect(location.pathname).toBe("/ingredients"));

it("AC-1, AC-2: a new ingredient says what is missing, then is saved, and Undo erases it", async () => {
  await open();
  click("New ingredient");
  const dialog = await screen.findByRole("dialog", { name: "New ingredient" });
  click("Add ingredient");
  expect(dialog.textContent).toContain("5 fields to fix");
  expect(document.activeElement).toBe(
    screen.getByRole("textbox", { name: "Name" }),
  );
  type("Name", "oats");
  expect(dialog.textContent).toContain("“Oats” already exists");
  type("Name", "Rice");
  type("Carbs", "28");
  type("Protein", "2,7");
  type("Fat", "0,3");
  click("Use 126 kcal");
  type(/^Other names/, "riz");
  type(/^Usual portion/, "160");
  click("Add ingredient");
  await screen.findByText(/^Added/);
  expect(sent("POST")[0]).toMatchObject({
    url: "/api/ingredients",
    body: {
      name: "Rice",
      secondName: "riz",
      category: "veggies",
      kcal100g: 126,
      protein100g: 2.7,
      portionG: 160,
    },
  });
  await isClosed();
  click("Undo");
  await waitFor(() => expect(sent("DELETE")).toHaveLength(1));
});

it("comes back to the Fridge with the ingredient it asked for", async () => {
  await open("/ingredients/new?fridge");
  await screen.findByRole("dialog", { name: "New ingredient" });
  type("Name", "Rice");
  type("Energy", "126");
  type("Carbs", "28");
  type("Protein", "2,7");
  type("Fat", "0,3");
  click("Add ingredient");
  await waitFor(() => expect(location.pathname).toBe("/fridge"));
  expect(location.search).toMatch(/^\?add=\d+$/);
});

it("offers to add an ingredient to the Fridge", async () => {
  await open();
  const menu = screen.getByRole("button", { name: "Actions for Oats" });
  fireEvent.click(menu);
  fireEvent.click(
    within(menu.closest("tr")!).getByRole("menuitem", {
      name: /^Add to Fridge/,
      hidden: true,
    }),
  );
  expect(location.pathname + location.search).toBe("/fridge?add=1");
});

it("edits an ingredient, and asks before losing the changes", async () => {
  await open();
  fireEvent.keyDown(rows()[1]!, { key: "e" });
  const dialog = await screen.findByRole("dialog", { name: "Edit ingredient" });
  expect(dialog.textContent).toContain("Oats · 1 recipe updates when you save");
  expect(dialog.textContent).toContain("food code 9310");
  type("Energy", "380");
  click("Cancel");
  expect(dialog.textContent).toContain("Discard your changes?");
  click("Keep editing");
  click("Save changes");
  await screen.findByText(/^Saved/);
  await isClosed();
  expect(changes[0]).toMatchObject({ name: "Oats", kcal100g: 380 });
  click("Undo");
  await waitFor(() => expect(changes[1]).toMatchObject({ kcal100g: 370 }));
});

it("says why the server refuses, and keeps what was typed", async () => {
  await open("/ingredients/2/edit");
  await screen.findByRole("dialog", { name: "Edit ingredient" });
  refusal = "Counted in pieces by these recipes: Omelette";
  fireEvent.click(screen.getByRole("radio", { name: "Grams" }));
  click("Save changes");
  await screen.findByText(`${refusal}.`);
  expect(screen.getByRole("dialog", { name: "Edit ingredient" })).toBeTruthy();
});

const LENTILS = {
  source: "ciqual",
  externalId: "20587",
  name: "Lentille corail, cuite",
  category: "veggies",
  kcal100g: 123,
  carbs100g: 16,
  protein100g: 10,
  fat100g: 1,
};
const found = (...items: object[]) => ({
  items,
  offUnavailable: false,
  manualOnly: false,
});

it("AC-15: imports from CIQUAL, after a review", async () => {
  answers["/api/ingredients/search?q=lentille&source=ciqual"] = found(LENTILS, {
    ...LENTILS,
    externalId: "9310",
    name: "Avoine",
    category: "grains",
  });
  await open();
  click("Import");
  const dialog = await screen.findByRole("dialog", {
    name: "Import an ingredient",
  });
  const field = screen.getByRole("combobox", { name: "Search CIQUAL foods" });
  fireEvent.change(field, { target: { value: "lentille" } });
  const [first] = await within(dialog).findAllByRole("option");
  fireEvent.keyDown(field, { key: "Enter" });
  expect(first!.getAttribute("aria-selected")).toBe("true");
  fireEvent.keyDown(field, { key: "ArrowDown" });
  expect(dialog.textContent).toContain("You already have Oats");
  fireEvent.click(first!);
  click("Review and add");
  await screen.findByRole("dialog", { name: "Review the import" });
  click("Add ingredient");
  await screen.findByText(/from CIQUAL$/);
  await isClosed();
  expect(sent("POST")[0]).toMatchObject({
    url: "/api/ingredients/import",
    body: { source: "ciqual", externalId: "20587" },
  });
});

it("checks a barcode, then looks it up", async () => {
  answers["/api/ingredients/search?q=3329770077003&source=off"] = found({
    source: "off",
    externalId: "3329770077003",
    name: "Skyr nature 0%",
    brand: "Yoplait",
    category: "others",
    kcal100g: 57,
    packQty: 800,
    packUnit: "g",
  });
  await open("/ingredients/import");
  const dialog = await screen.findByRole("dialog");
  click("Open Food Facts");
  const field = screen.getByRole("combobox", { name: "Name or barcode" });
  fireEvent.change(field, { target: { value: "3329770077009" } });
  click("Look up");
  expect(screen.getByRole("alert").textContent).toContain("should be 3");
  fireEvent.change(field, { target: { value: "3329770077003" } });
  fireEvent.keyDown(field, { key: "Enter" });
  await within(dialog).findByRole("option");
  expect(dialog.textContent).toContain("Yoplait · 3329770077003");
  expect(dialog.textContent).toContain("800 g");
  click("Review and add");
  expect(
    await screen.findByRole("textbox", { name: "Pack size" }),
  ).toHaveProperty("value", "800");
});

it("compares, adds one, and selects them in the table", async () => {
  await open();
  fireEvent.keyDown(rows()[1]!, { key: "c" });
  const dialog = await screen.findByRole("dialog", {
    name: "Compare 2 ingredients",
  });
  expect(dialog.textContent).toContain("Oats brings the most protein");
  click("Per 100 kcal");
  expect(dialog.textContent).toContain("for the same kcal");
  fireEvent.click(within(dialog).getByText("Egg"));
  expect(screen.getByRole("dialog").textContent).toContain(
    "Compare 3 ingredients",
  );
  click("Select these in the table");
  expect(screen.getByText("Selected 3 ingredients in the table")).toBeTruthy();
});

it("deletes the unused ones, and Undo brings them back", async () => {
  await open();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Select every row shown" }),
  );
  click("Delete 2 unused");
  const dialog = await screen.findByRole("alertdialog", {
    name: "Delete 2 unused ingredients?",
  });
  expect(dialog.textContent).toContain("1 selected ingredient stays");
  click("Delete 2");
  await screen.findByText("Deleted 2 unused ingredients");
  click("Undo");
  await screen.findByText("Undone");
  expect(sent("PUT").map(({ body }) => body)).toEqual([
    { ids: [2, 3], archived: true },
    { ids: [2, 3], archived: false },
  ]);
});

it("AC-9: replaces an ingredient that a recipe uses, then deletes it, with Undo", async () => {
  await open();
  fireEvent.keyDown(rows()[1]!, { key: "Delete" });
  const dialog = await screen.findByRole("dialog", {
    name: "“Oats” is used in 1 recipe",
  });
  await within(dialog).findByText("100 g · 2 serv.");
  fireEvent.click(within(dialog).getByRole("radio", { name: /^Egg/ }));
  // Oats: 370 kcal, egg: 140, for 50 g a serving.
  expect(dialog.textContent).toContain("−115");
  fireEvent.click(
    within(dialog).getByRole("checkbox", { name: /Keep each recipe’s kcal/ }),
  );
  expect(dialog.textContent).toContain("100 → 264");
  expect(dialog.textContent).toContain("±0");
  click("Replace in 1 recipe and delete");
  await screen.findByText(/then deleted it$/);
  click("Undo");
  await screen.findByText("Undone");
  expect(requests.map(({ method, url }) => `${method} ${url}`)).toEqual([
    "POST /api/ingredients/1/replace",
    "PUT /api/ingredients/archived",
    "PUT /api/ingredients/archived",
    "POST /api/ingredients/1/replace/undo",
  ]);
  expect(requests[0]!.body).toEqual({ ingredientId: 2, match: "energy" });
});

it("moves the selected ones to a category, and duplicates one", async () => {
  await open();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Egg" }));
  const bar = screen.getByRole("region", { name: "Selection" });
  fireEvent.click(within(bar).getByText("Dairy"));
  await screen.findByText(/^Moved/);
  expect(changes).toEqual([{ category: "dairy" }]);
  fireEvent.keyDown(rows()[1]!, { key: "d" });
  await screen.findByText(/^Duplicated as/);
  expect(sent("POST")[0]!.body).toMatchObject({ name: "Oats (copy)" });
});

it("takes the kcal of the macros from the panel", async () => {
  await open("/ingredients/3");
  await screen.findByRole("dialog", { name: "Wine" });
  click(/^Use 11/);
  await screen.findByText(/now has the kcal of its macros/);
  expect(changes).toEqual([{ kcal100g: 11 }]);
});

it("Tab goes to the next number, and a wrong one is refused", async () => {
  await open();
  fireEvent.keyDown(rows()[1]!, { key: "F2" });
  const field = () => screen.getByRole("textbox");
  fireEvent.keyDown(field(), { key: "Tab" });
  expect(field().getAttribute("aria-label")).toBe("Carbs of Oats");
  fireEvent.change(field(), { target: { value: "120" } });
  fireEvent.keyDown(field(), { key: "Enter" });
  expect(screen.getByText("At most 100 g in 100 g")).toBeTruthy();
  fireEvent.blur(field());
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(changes).toEqual([]);
});

it("the arrows go from dot to dot, with the details, and light up the row", async () => {
  await open();
  const dot = (name: RegExp) => screen.getByRole("button", { name });
  fireEvent.focus(dot(/^Wine: \d/));
  expect(screen.getByRole("tooltip", { hidden: true }).textContent).toContain(
    "macros say 11",
  );
  expect(rows()[2]!.className).toContain("isHl");
  dot(/^Wine: \d/).focus();
  fireEvent.keyDown(dot(/^Wine: \d/), { key: "ArrowRight" });
  expect(document.activeElement).toBe(dot(/^Oats: \d/));
});

it("has no axe violations in the windows", async () => {
  await open("/ingredients/1/edit");
  const check = async () =>
    expect(await axeViolations(document.body)).toEqual([]);
  await screen.findByRole("dialog", { name: "Edit ingredient" });
  await check();
  click("Cancel");
  fireEvent.click(
    (await screen.findAllByRole("button", { name: "Close" }))[0]!,
  );
  await isClosed();
  fireEvent.keyDown(rows()[1]!, { key: "c" });
  await screen.findByRole("dialog", { name: "Compare 2 ingredients" });
  await check();
  click("Done");
  fireEvent.keyDown(rows()[1]!, { key: "Delete" });
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByText("100 g · 2 serv.");
  fireEvent.click(within(dialog).getByRole("radio", { name: /^Egg/ }));
  await check();
});
