import { expect, it } from "vitest";
import { recipe } from "./fixtures.ts";
import { MAP, placeDishes, scaleOf } from "./map.ts";

it("goes at least to 700 kcal and 50 g, and further when a recipe does", () => {
  expect(scaleOf([])).toMatchObject({ maxKcal: 700, maxProtein: 50 });
  const big = recipe({ kcalPerServing: 910, proteinPerServing: 61 });
  expect(scaleOf([big])).toMatchObject({ maxKcal: 1000, maxProtein: 70 });
});

it("moves two dishes at the same place apart, inside the map", () => {
  const recipes = [recipe({ id: 1 }), recipe({ id: 2 })];
  const [a, b] = placeDishes(recipes, scaleOf(recipes));
  expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThan(25);
  for (const { x, y } of [a!, b!]) {
    expect(x).toBeLessThan(MAP.width);
    expect(y).toBeGreaterThan(0);
  }
});
