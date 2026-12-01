import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalScroll } from "./helpers.ts";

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
  await command.getByRole("textbox").fill("Ingredients");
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
    await page.getByRole("button", { name: "Add food" }).click();
    const pick = page.getByRole("dialog", { name: /Add food/ });
    await pick
      .getByRole("searchbox", { name: "Search foods and recipes" })
      .fill(unique);
    await pick.getByRole("button", { name: new RegExp(unique) }).click();
    await pick.getByRole("spinbutton", { name: "Quantity" }).fill("150");
    const added = page.waitForResponse(
      (response) =>
        response.url().endsWith("/entries") &&
        response.request().method() === "POST" &&
        response.status() === 201,
    );
    await pick.getByRole("button", { name: "Add", exact: true }).click();
    const entry = await (await added).json();
    expect(entry).toMatchObject({
      date: day,
      ingredientId,
      eatenServings: 150,
    });
    await expect(page.getByText("150 g", { exact: true })).toBeVisible();
    await request.delete(`/api/plans/${entry.isoWeek}/entries/${entry.id}`);
  } finally {
    await request.put(sourceUrl, { data: previous });
    if (ingredientId) await request.delete(`/api/ingredients/${ingredientId}`);
  }
});
