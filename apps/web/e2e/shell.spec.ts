import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers.ts";

test("SPEC-001 shell: the built app serves the Today page with no axe violations", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Today" }),
  ).toBeVisible();
  await expectNoAxeViolations(page);
});

test("the sidebar is a column, then an icon rail up to 900 px, then a top bar up to 640 px", async ({
  page,
}) => {
  const nav = page.getByRole("navigation", { name: "Main" });
  await page.goto("/");
  await expect(nav.getByRole("link")).toHaveCount(7);
  for (const [width, column] of [
    [1280, 236],
    [901, 236],
    [900, 72],
    [641, 72],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    expect((await page.getByRole("banner").first().boundingBox())!.width).toBe(
      column,
    );
  }
  await page.setViewportSize({ width: 390, height: 800 });
  expect((await nav.boundingBox())!.y).toBeLessThan(80);
  await expect(nav.getByRole("link", { name: "Ingredients" })).toBeVisible();
});

test("ADR-0012: a tab changes the page without reloading, and Back returns", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => ((window as { loaded?: 1 }).loaded = 1));

  await page.getByRole("link", { name: "Recipes" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Recipes" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/recipes");
  expect(await page.evaluate(() => (window as { loaded?: 1 }).loaded)).toBe(1);
  await expect(page.getByRole("link", { name: "Recipes" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await page.goBack();
  await expect(
    page.getByRole("heading", { level: 1, name: "Today" }),
  ).toBeVisible();
});

test("ADR-0012: a deep link opens its page, and an unknown path shows Page not found", async ({
  page,
}) => {
  await page.goto("/plan/2026-W40");
  await expect(
    page.getByRole("heading", { level: 1, name: "Week 40" }),
  ).toBeVisible();
  await page.goto("/nope");
  await expect(
    page.getByRole("heading", { level: 1, name: "Page not found" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
});

test("SPEC-001 AC-4: a production build has no playground", async ({
  page,
}) => {
  const scripts: Promise<string>[] = [];
  page.on("response", (res) => {
    if (res.url().endsWith(".js")) scripts.push(res.text());
  });

  await page.goto("/playground");

  await expect(
    page.getByRole("heading", { level: 1, name: "Page not found" }),
  ).toBeVisible();
  const code = (await Promise.all(scripts)).join("\n");
  expect(code).not.toContain("No components yet");
  expect(code).not.toContain("playground-page");
});

test("reduced motion stops the endless animations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Today" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations === Infinity)
            .length,
      ),
    )
    .toBe(0);
});
