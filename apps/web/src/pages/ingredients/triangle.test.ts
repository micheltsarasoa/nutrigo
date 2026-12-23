import { expect, it } from "vitest";
import { food } from "./fixtures.ts";
import { pantryOf } from "./pantry.ts";
import { namedDots, placeFoods, triangle } from "./triangle.ts";

const SHAPE = triangle({ x: 200, y: 0 }, 400);
const pure = (id: number, carbs: number, protein: number, fat: number) =>
  food({
    id,
    name: `Food ${id}`,
    carbs100g: carbs,
    protein100g: protein,
    fat100g: fat,
  });
const place = (...foods: ReturnType<typeof food>[]) =>
  placeFoods(pantryOf(foods, []), SHAPE);

it("puts a pure macro in its corner, and water in the middle", () => {
  const [carbs, protein, fat, water] = place(
    pure(1, 10, 0, 0),
    pure(2, 0, 10, 0),
    pure(3, 0, 0, 10),
    pure(4, 0, 0, 0),
  );
  expect(carbs).toMatchObject(SHAPE.carbs);
  expect(protein).toMatchObject(SHAPE.protein);
  expect(fat).toMatchObject(SHAPE.fat);
  expect(water!.x).toBeCloseTo(200);
});

it("keeps two foods at the same place apart, and inside the triangle", () => {
  const [a, b] = place(pure(1, 5, 5, 5), pure(2, 5, 5, 5));
  expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThan(a!.radius);
  const [corner] = place(pure(1, 10, 0, 0), pure(2, 10, 0, 0));
  expect(corner!.x).toBeGreaterThanOrEqual(SHAPE.carbs.x);
  expect(corner!.y).toBeLessThanOrEqual(SHAPE.carbs.y);
});

it("writes one name when two would touch", () => {
  const dots = place(pure(1, 5, 5, 5), pure(2, 5, 5, 5), pure(3, 0, 10, 0));
  expect(namedDots(dots, SHAPE).map(({ name }) => name)).toEqual([
    "Food 1",
    "Food 3",
  ]);
});
