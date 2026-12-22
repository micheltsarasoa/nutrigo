import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalScroll } from "./helpers.ts";

test("the proposal's nutrition panel precedes the diary and weekly sidebar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const hero = page.locator("[data-surface=hero]");
  await expect(hero).toBeVisible();
  await expect(hero).toHaveCSS("border-top-left-radius", "32px");
  await expect(hero).toHaveCSS("background-image", /radial-gradient/);
  const diary = page.getByRole("region", { name: "Food diary" });
  const trend = page.getByRole("complementary", { name: "Week and quick add" });
  await expect(diary).toBeVisible();
  await expect(trend).toBeVisible();
  const [overviewBox, diaryBox, trendBox] = await Promise.all([
    hero.boundingBox(),
    diary.boundingBox(),
    trend.boundingBox(),
  ]);
  expect(overviewBox!.y + overviewBox!.height).toBeLessThan(diaryBox!.y);
  expect(trendBox!.x).toBeGreaterThan(diaryBox!.x + diaryBox!.width);
  await expectNoHorizontalScroll(page);
});

test("SPEC-009 AC-1: the six desktop pages are reachable by keyboard at 1440 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Search and commands" }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  const command = page.getByRole("dialog", { name: "Search and commands" });
  await expect(command).toBeVisible();
  await command.getByRole("combobox").fill("Ingredients");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ingredients$/);
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveCount(6);
  await expect(nav.getByRole("link", { name: "Ingredients" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expectNoHorizontalScroll(page);
  await expectNoAxeViolations(page);
});

test("SPEC-009 AC-2 and AC-4: review a CIQUAL food before saving and log its quantity", async ({
  page,
  request,
}) => {
  const sourceUrl = "/api/settings/nutrition-sources";
  const previous = await (await request.get(sourceUrl)).json();
  await request.put(sourceUrl, { data: { ciqual: true, off: false } });
  let ingredientId: number | undefined;
  const day = new Date().toLocaleDateString("en-CA");
  const unique = `Ciqual test courgette ${Date.now()}`;
  try {
    await page.goto("/ingredients");
    await page.getByRole("button", { name: "Import ingredient" }).click();
    const dialog = page.getByRole("dialog", { name: "Import an ingredient" });
    await dialog
      .getByRole("textbox", { name: "Food name or barcode" })
      .fill("courgette");
    await dialog.getByRole("button", { name: "Search", exact: true }).click();
    await dialog
      .getByRole("button", { name: /Courgette, chair et peau, crue/i })
      .first()
      .click();
    await expect(page.getByText(/Review values from Ciqual/)).toBeVisible();
    await page.getByRole("textbox", { name: "Name" }).fill(unique);
    const [saved] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/ingredients/import") &&
          response.request().method() === "POST",
      ),
      page.getByRole("button", { name: "Save", exact: true }).click(),
    ]);
    expect(saved.status(), await saved.text()).toBe(201);
    const ingredient = await saved.json();
    ingredientId = ingredient.id;
    expect(ingredient.source).toBe("ciqual");
    await page.goto("/");
    await page.getByRole("heading", { name: "Food diary" }).waitFor();
    await page.keyboard.press("n");
    const pick = page.getByRole("dialog", { name: /Add food/ });
    await pick
      .getByRole("combobox", { name: "Search foods and recipes" })
      .fill(unique);
    await pick.getByRole("option", { name: new RegExp(unique) }).click();
    await pick
      .getByRole("spinbutton", { name: "Quantity in grams" })
      .fill("150");
    const added = page.waitForResponse(
      (response) =>
        response.url().endsWith("/entries") &&
        response.request().method() === "POST" &&
        response.status() === 201,
    );
    await pick.getByRole("button", { name: /^Add to/ }).click();
    const entry = await (await added).json();
    expect(entry).toMatchObject({
      date: day,
      ingredientId,
      eatenServings: 150,
    });
    await expect(
      page.getByRole("button", { name: `${unique}, 150 g` }),
    ).toBeVisible();
    await request.delete(`/api/plans/${entry.isoWeek}/entries/${entry.id}`);
  } finally {
    await request.put(sourceUrl, { data: previous });
    if (ingredientId) await request.delete(`/api/ingredients/${ingredientId}`);
  }
});

test("SPEC-009 AC-3: edit a nutrient and compare ingredients from the desktop table", async ({
  page,
  request,
}) => {
  const names = ["Comparison oats", "Comparison barley"];
  const ids: number[] = [];
  try {
    for (const name of names) {
      const response = await request.post("/api/ingredients", {
        data: {
          name,
          category: "grains",
          kcal100g: 389,
          carbs100g: 66,
          protein100g: 17,
          fat100g: 7,
          defaultUnit: "g",
        },
      });
      expect(response.status(), await response.text()).toBe(201);
      ids.push((await response.json()).id);
    }

    await page.goto("/ingredients");
    await page
      .getByRole("button", { name: /Edit kcal for Comparison oats/ })
      .click();
    await page
      .getByRole("textbox", { name: "kcal for Comparison oats" })
      .fill("380");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("button", { name: /Edit kcal for Comparison oats · 380/ }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Select to compare" }).click();
    for (const name of names) {
      await page.getByRole("checkbox", { name: `Compare ${name}` }).check();
    }
    await page.getByRole("button", { name: "Compare selected" }).click();
    const table = page.getByRole("table", {
      name: "Ingredient comparison per 100 g",
    });
    await expect(
      table.getByRole("row", { name: /Comparison oats/ }),
    ).toContainText("380");
    await expect(
      table.getByRole("row", { name: /Comparison barley/ }),
    ).toContainText("389");
  } finally {
    for (const id of ids) await request.delete(`/api/ingredients/${id}`);
  }
});
