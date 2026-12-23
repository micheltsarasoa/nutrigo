import { type APIRequestContext, expect, test } from "@playwright/test";
import {
  expectNoAxeViolations,
  expectNoHorizontalScroll,
  expectTapTargets,
  holdStill,
  SMOOTHING,
} from "./helpers.ts";

// SPEC-005 AC-1 to AC-11 on the desktop project (its own API server and SQLite file). The pages
// open 2026-W40 by URL, so the clock stays real: a faked past clock would make every edit older
// than the server's updated_at and lose last-write-wins. Offline cases use context.setOffline.
const W = "2026-W40";
const LIST = `/api/shopping-lists/${W}`;
const MONDAYS = (n: number) =>
  new Date(Date.UTC(2026, 8, 28) - n * 7 * 86_400_000)
    .toISOString()
    .slice(0, 10);

test.beforeEach(async ({ request }) => {
  await wipe(request);
});
test.afterEach(async ({ request }) => wipe(request));

async function wipe(request: APIRequestContext) {
  // Lists and plans of the 8 weeks, then recipes and ingredients.
  for (let n = 0; n < 8; n++) {
    const week = isoWeekOfMonday(n);
    const plan = await (await request.get(`/api/plans/${week}`)).json();
    for (const day of plan.days)
      for (const entry of Object.values<{ id: number }[]>(day.slots).flat())
        await request.delete(`/api/plans/${week}/entries/${entry.id}`);
    const list = await request.get(`/api/shopping-lists/${week}`);
    if (list.ok())
      for (const item of (await list.json()).items)
        await request.delete(`/api/shopping-lists/${week}/items/${item.id}`);
  }
  for (const r of await (await request.get("/api/recipes")).json())
    await request.delete(`/api/recipes/${r.id}`);
  for (const i of await (await request.get("/api/ingredients")).json())
    await request.delete(`/api/ingredients/${i.id}`);
}
const isoWeekOfMonday = (n: number) =>
  `2026-W${String(40 - n).padStart(2, "0")}`;

const ingredient = async (request: APIRequestContext, data: object) =>
  (await (await request.post("/api/ingredients", { data })).json()) as {
    id: number;
  };
const base = {
  kcal100g: 380,
  carbs100g: 60,
  protein100g: 12,
  fat100g: 7,
  defaultUnit: "g",
};
async function recipe(
  request: APIRequestContext,
  name: string,
  lines: [number, number][],
  date: string,
  week = W,
) {
  const r = await (
    await request.post("/api/recipes", {
      data: {
        name,
        mealTypes: ["dinner"],
        servings: 1,
        ingredients: lines.map(([ingredientId, quantity]) => ({
          ingredientId,
          quantity,
          unit: "g",
        })),
        steps: [{ title: "Cook", body: "" }],
        tools: [],
      },
    })
  ).json();
  await request.post(`/api/plans/${week}/entries`, {
    data: { date, slot: "dinner", recipeId: r.id, servings: 1 },
  });
  return r as { id: number };
}

// Oats in 3 recipes (60 + 80 + 40 g), priced €1.20 per 500 g; Rice has no price.
async function seed(request: APIRequestContext) {
  const oats = await ingredient(request, {
    ...base,
    name: "Oats",
    category: "grains",
    priceCents: 120,
    pricePackQty: 500,
    pricePackUnit: "g",
  });
  const rice = await ingredient(request, {
    ...base,
    name: "Rice",
    category: "grains",
  });
  await recipe(request, "Porridge", [[oats.id, 60]], "2026-09-28");
  await recipe(request, "Granola", [[oats.id, 80]], "2026-09-29");
  await recipe(
    request,
    "Flapjack",
    [
      [oats.id, 40],
      [rice.id, 100],
    ],
    "2026-09-30",
  );
  return { oats, rice };
}

async function seedPreviousList(request: APIRequestContext, oatsId: number) {
  const previous = isoWeekOfMonday(1);
  await recipe(
    request,
    "Earlier porridge",
    [[oatsId, 20]],
    MONDAYS(1),
    previous,
  );
  const generated = await request.post(
    `/api/shopping-lists/${previous}/generate`,
    {
      data: { mode: "regenerate" },
    },
  );
  expect(generated.ok()).toBe(true);
}

// A list from an earlier run may still exist (items are wiped, the list row stays).
const generate = async (page: import("@playwright/test").Page) => {
  await page.goto(`/groceries/${W}`);
  const first = page.getByRole("button", { name: "Generate list" });
  const again = page.getByRole("button", { name: "Regenerate" });
  await expect(first.or(again)).toBeVisible();
  if (await first.isVisible()) await first.click();
  else {
    // Not by the button: after a wipe the ids start again, so the plan looks unchanged.
    await page.request.post(`${LIST}/generate`, {
      data: { mode: "regenerate" },
    });
    await page.reload();
  }
  await expect(page.getByLabel("Mark Oats as bought")).toBeVisible();
};

/** They show the weeks left by the other tests. The demo's captures have them (pages.spec.ts). */
const hideInsights = (page: import("@playwright/test").Page) =>
  page.addStyleTag({
    content: "[aria-labelledby=insights-title] { display: none; }",
  });

/** The server's clock is the real one: these two texts change at each run. */
async function hideBuildTimes(page: import("@playwright/test").Page) {
  // A rule, because a full-page capture may draw the list again.
  await page.addStyleTag({
    content: "#list-title + p { visibility: hidden; }",
  });
  for (const found of await page.getByText(/BUILT .* \d\d:\d\d/i).all())
    await found.evaluate((node) => (node.style.visibility = "hidden"));
}

test("SPEC-005 AC-1, AC-3, AC-4: merged quantity, priced estimate, excluded items", async ({
  page,
  request,
}) => {
  // Another test may have saved targets: the sidebar shows them.
  await page.route("**/api/targets", (route) => route.fulfill({ json: null }));
  const { oats } = await seed(request);
  await seedPreviousList(request, oats.id);
  await page.clock.setFixedTime(new Date("2026-10-07T12:00:00Z"));
  await generate(page);
  await expect(page.getByText("180 g", { exact: true })).toBeVisible();
  await expect(page.getByText(/~1,20\s€/).first()).toBeVisible();
  await expect(page.getByText("estimate excludes 1 item")).toBeVisible();
  await expectNoAxeViolations(page);
  // Without the message, and the "New" of a list that was there before.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Spending insights" }),
  ).toBeVisible();
  await page.mouse.move(0, 0); // or a row lights up
  await holdStill(page);
  await hideInsights(page);
  await hideBuildTimes(page);
  await expect(page).toHaveScreenshot("groceries-1280.png", {
    fullPage: true,
    ...SMOOTHING,
  });
});

test("SPEC-005 AC-5: regenerate keeps ticks and manual items", async ({
  page,
  request,
}) => {
  const { oats } = await seed(request);
  await generate(page);
  await page.getByLabel("Mark Oats as bought").click();
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("textbox", { name: "Item" }).fill("Tape");
  await page.getByRole("button", { name: "Add to list" }).click();
  await expect(page.getByLabel("Mark Tape as bought")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Review changes" }),
  ).toHaveCount(0);
  await recipe(request, "Muesli", [[oats.id, 20]], "2026-10-01");
  await page.reload();
  await page.getByRole("button", { name: "Review changes" }).click();
  await expect(page.getByText("1 quantities change")).toBeVisible();
  await page.getByRole("button", { name: "Update the list" }).click();
  await expect(page.getByText("200 g")).toBeVisible();
  await expect(page.getByLabel("Mark Oats as not bought")).toBeVisible();
  await expect(page.getByLabel("Mark Tape as bought")).toBeVisible();
});

test("SPEC-005 AC-9: the actual price is kept", async ({ page, request }) => {
  await seed(request);
  await generate(page);
  await page.getByLabel("Mark Oats as bought").click();
  await page.getByLabel("Actual price of Oats").fill("3,00");
  await page.getByLabel("Actual price of Oats").blur();
  await expect
    .poll(async () => (await (await request.get(LIST)).json()).actualCents)
    .toBe(300);
  await page.reload();
  await expect(page.getByLabel("Actual price of Oats")).toHaveValue(/3[.,]00/);
  const list = await (await request.get(LIST)).json();
  expect(list.actualCents).toBe(300);
});

test("SPEC-005 AC-6, AC-7: offline changes show at once and sync when back online", async ({
  page,
  request,
  context,
}) => {
  await seed(request);
  await generate(page);
  await context.setOffline(true);
  await page.getByLabel("Mark Oats as bought").click();
  await page.getByLabel("Mark Rice as bought").click();
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByRole("textbox", { name: "Item" }).fill("Tape");
  await page.getByRole("button", { name: "Add to list" }).click();
  await expect(page.getByText("Offline · 3 changes pending")).toBeVisible();
  await expect(page.getByLabel("Mark Oats as not bought")).toBeVisible();

  await context.setOffline(false);
  await expect
    .poll(async () =>
      (await (await request.get(LIST)).json()).items.map(
        (i: { label: string }) => i.label,
      ),
    )
    .toContain("Tape");
  await expect(page.getByText(/changes? pending$/)).toHaveCount(0);
  const list = await (await request.get(LIST)).json();
  const bought = list.items.filter(
    (i: { purchasedAt: string | null }) => i.purchasedAt,
  );
  expect(bought).toHaveLength(2);
});

test("the 390 px list restores unsent changes after the page is closed offline", async ({
  context,
  page,
  request,
}) => {
  await seed(request);
  const generated = await request.post(`${LIST}/generate`, {
    data: { mode: "regenerate" },
  });
  expect(generated.ok()).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/groceries/${W}`);
  await expect(page.getByRole("button", { name: "Add item" })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.evaluate(async (url) => {
    await (await fetch(url)).json();
  }, LIST);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Add item" }).click();
  await page
    .getByRole("textbox", { name: "Item" })
    .fill("Offline paper towels");
  await page.getByRole("button", { name: "Add to list" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Mark Offline paper towels as bought" }),
  ).toBeVisible();
  await expect(page.getByText(/1 change pending/)).toBeVisible();
  await page.close();
  const reopened = await context.newPage();
  await reopened.setViewportSize({ width: 390, height: 844 });
  await reopened.goto(`/groceries/${W}`);
  await expect(
    reopened.getByRole("checkbox", {
      name: "Mark Offline paper towels as bought",
    }),
  ).toBeVisible();
  await context.setOffline(false);
  await expect
    .poll(async () => {
      const body = await (await request.get(LIST)).json();
      return body.items.filter(
        (item: { label: string }) => item.label === "Offline paper towels",
      ).length;
    })
    .toBe(1);
});

test("SPEC-005 AC-8: the latest edit wins after an offline conflict", async ({
  page,
  request,
  context,
}) => {
  await seed(request);
  await generate(page);
  const list = await (await request.get(LIST)).json();
  const oats = list.items.find((i: { label: string }) => i.label === "Oats");
  await context.setOffline(true);
  await page.getByLabel("Mark Oats as bought").click();
  await expect(page.getByText("Offline · 1 change pending")).toBeVisible();
  // The laptop edits the same item later (updated_at in the future wins).
  await request.patch(`${LIST}/items`, {
    data: [
      {
        id: oats.id,
        patch: { actualCostCents: 250 },
        updatedAt: "2099-01-01T00:00:00.000Z",
      },
    ],
  });
  await context.setOffline(false);
  await expect(page.getByText(/changes? pending$/)).toHaveCount(0);
  const after = await (await request.get(LIST)).json();
  const item = after.items.find((i: { label: string }) => i.label === "Oats");
  expect(item.purchasedAt).toBeNull();
  expect(item.actualCostCents).toBe(250);
});

test("SPEC-005 AC-10: insights show the weekly spend and the category donut", async ({
  page,
  request,
}) => {
  const oats = await ingredient(request, {
    ...base,
    name: "Oats",
    category: "grains",
    priceCents: 120,
    pricePackQty: 500,
    pricePackUnit: "g",
  });
  for (let n = 7; n >= 0; n--) {
    const week = isoWeekOfMonday(n);
    await recipe(
      request,
      `Porridge ${week}`,
      [[oats.id, 60 + n * 10]],
      MONDAYS(n),
      week,
    );
    await request.post(`/api/shopping-lists/${week}/generate`, {
      data: { mode: "regenerate" },
    });
  }
  await page.goto(`/groceries/${W}`);
  const spend = page.getByRole("article", { name: "Weekly spend" });
  await expect(
    spend.getByRole("img", { name: /^Week 3|^Week 40/ }),
  ).toHaveCount(8);
  await expect(
    page.getByRole("img", { name: "Spend by category" }),
  ).toBeVisible();
  await spend.getByRole("button", { name: "Table" }).click();
  // The heading and the 8 weeks.
  await expect(
    spend.getByRole("table", { name: "Weekly spend" }).getByRole("row"),
  ).toHaveCount(9);
  await expectNoAxeViolations(page);
});

test("SPEC-005 AC-11: the phone list is grouped, has progress and a sticky Add item", async ({
  page,
  request,
}) => {
  const { oats } = await seed(request);
  await seedPreviousList(request, oats.id);
  await request.post(`${LIST}/generate`, { data: { mode: "regenerate" } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date("2026-10-07T12:00:00Z"));
  await page.goto(`/groceries/${W}`);
  await expect(page.getByRole("button", { name: /switch week/ })).toBeVisible();
  await expectNoHorizontalScroll(page);
  const progress = page.getByRole("progressbar", { name: "Shopping progress" });
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
  await expect(progress).toHaveAttribute("aria-valuemax", "2");
  await expect(page.getByRole("heading", { name: /Grains/i })).toBeVisible();
  // The checkbox sits in a 44 px label (Checkbox atom); that label is the tap target.
  await expectTapTargets(
    page,
    page.locator("label").filter({ has: page.getByRole("checkbox") }),
  );
  const add = page.getByRole("button", { name: "Add item" });
  await expect(add).toBeVisible();
  // It follows the list; the spending insights come after.
  await page.getByRole("checkbox").last().scrollIntoViewIfNeeded();
  await expect(add).toBeInViewport();
  await expectNoAxeViolations(page);
  await holdStill(page);
  await hideInsights(page);
  await hideBuildTimes(page);
  await expect(page).toHaveScreenshot("groceries-390.png", {
    fullPage: true,
    ...SMOOTHING,
  });

  await page.getByRole("searchbox", { name: "Search groceries" }).fill("rIc");
  await expect(page.getByLabel("Mark Rice as bought")).toBeVisible();
  await expect(page.getByLabel("Mark Oats as bought")).toHaveCount(0);
  await page.getByLabel("Mark Rice as bought").scrollIntoViewIfNeeded();
  await expect(add).toBeInViewport();

  await page.getByRole("button", { name: "Store mode" }).click();
  await expectNoHorizontalScroll(page);
  await page.getByRole("checkbox", { name: /^Oats/ }).click();
  await page.getByRole("button", { name: /^Same as estimate/ }).click();
  await page.getByRole("button", { name: "Leave store mode" }).click();
  await expect(progress).toHaveAttribute("aria-valuenow", "1");
});

test("Groceries: an own quantity, its Undo, and its way back to the plan", async ({
  page,
  request,
}) => {
  await seed(request);
  await generate(page);
  const oats = async () => {
    const { items } = await (await request.get(LIST)).json();
    return items.find((i: { label: string }) => i.label === "Oats").quantity;
  };
  await page.getByRole("button", { name: "More Oats" }).click();
  await expect(page.getByText("+10 g on top of the plan")).toBeVisible();
  await expect.poll(oats).toBe(190);
  await page.getByRole("button", { name: "Actions for Oats" }).click();
  await page.getByRole("menuitem", { name: /Back to the plan/ }).click();
  await expect.poll(oats).toBe(180);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(oats).toBe(190);
});

test("Groceries: a pack's price, from the list", async ({ page, request }) => {
  await seed(request);
  await generate(page);
  await page.getByRole("button", { name: "Add price for Rice" }).click();
  await page.getByLabel("Price of a pack").fill("2,50");
  await page.getByLabel("Pack size").fill("1000");
  await page.getByRole("button", { name: "Save price" }).click();
  await expect(page.getByText(/^Price saved for Rice/)).toBeVisible();
  const foods = await (await request.get("/api/ingredients")).json();
  expect(foods.find((f: { name: string }) => f.name === "Rice")).toMatchObject({
    priceCents: 250,
    pricePackQty: 1000,
  });
});

test("Groceries: add, edit and delete an item of your own, from the keyboard", async ({
  page,
  request,
}) => {
  await seed(request);
  await generate(page);
  const own = async () => {
    const { items } = await (await request.get(LIST)).json();
    return items.find((i: { clientId?: string }) => i.clientId);
  };
  await page.keyboard.press("a");
  await page.getByRole("textbox", { name: "Item" }).fill("Kitchen paper");
  await page.getByLabel("Unit").selectOption("pack");
  await page.getByRole("dialog").getByLabel("Price").fill("2,89");
  await page.keyboard.press("Enter");
  await expect
    .poll(own)
    .toMatchObject({ label: "Kitchen paper", unit: "pack", estCostCents: 289 });
  const row = page.getByRole("row", { name: /Kitchen paper/ });
  await expect(row).toBeFocused();
  await page.keyboard.press("e");
  await page.getByRole("textbox", { name: "Note" }).fill("The big one");
  await page.keyboard.press("Enter");
  await expect.poll(own).toMatchObject({ note: "The big one" });
  await row.focus();
  await page.keyboard.press("Delete");
  await expect.poll(own).toMatchObject({ removed: true });
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(page.getByLabel("Mark Kitchen paper as bought")).toBeVisible();
});

test("Groceries: several rows at once", async ({ page, request }) => {
  await seed(request);
  await generate(page);
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("checkbox", { name: "Select every row shown" }).check();
  await page.getByRole("button", { name: "Mark purchased" }).click();
  await expect(page.getByLabel("Mark Oats as not bought")).toBeVisible();
  await expect(page.getByLabel("Mark Rice as not bought")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: "Selection" })).toHaveCount(0);
});

test("Groceries: store mode, to the end of the shopping", async ({
  page,
  request,
}) => {
  await seed(request);
  await generate(page);
  await page.keyboard.press("s");
  await expect(page.getByRole("checkbox", { name: /^Oats/ })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByLabel(/^What did you pay for/)).toBeFocused();
  await page.keyboard.type("1,10");
  await page.keyboard.press("Enter");
  await page.getByRole("checkbox", { name: /^Rice/ }).press("Space");
  await expect(page.getByLabel(/^What did you pay for/)).toBeFocused();
  await page.keyboard.press("Escape"); // no price
  await expect(
    page.getByRole("heading", { name: "Basket complete" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to the list" }).click();
  await expect(
    page.getByRole("heading", { name: /All 2 items/ }),
  ).toBeVisible();
  const list = await (await request.get(LIST)).json();
  expect(list.actualCents).toBe(110);
});

test("Groceries: add from the palette, and copy as text", async ({
  page,
  request,
  context,
}) => {
  await seed(request);
  await generate(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("pain");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Mark Pain as bought")).toBeVisible();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy list" }).click();
  // Not a click: while the menu opens, Playwright may scroll and miss it.
  await expect(
    page.getByRole("menuitem", { name: /left to buy/ }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Copied what’s left")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("☐ Oats · 180 g (1 pack of 500 g)");
});

test("PRD C-1: the saved locale writes the grocery amounts", async ({
  page,
  request,
}) => {
  await seed(request);
  await request.post(`${LIST}/generate`, { data: { mode: "regenerate" } });
  try {
    await request.put("/api/settings", { data: { locale: "en-IE" } });
    await page.goto(`/groceries/${W}`);
    await expect(page.getByText("~€1.20").first()).toBeVisible();
  } finally {
    await request.put("/api/settings", { data: { locale: "fr-FR" } });
  }
  await page.reload();
  await expect(page.getByText(/~1,20\s€/).first()).toBeVisible();
});
