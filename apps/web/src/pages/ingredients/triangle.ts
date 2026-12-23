import { energySplit } from "../shared/day.ts";
import { macrosOf, type PantryFood } from "./pantry.ts";

export type Point = { x: number; y: number };
/** Shares of the energy, from 0 to 1. */
type Split = { carbs: number; protein: number; fat: number };
/** Where each macro stands alone. */
export type Triangle = { carbs: Point; protein: Point; fat: Point };

export function triangle(top: Point, side: number): Triangle {
  const y = top.y + (side * Math.sqrt(3)) / 2;
  return {
    protein: top,
    carbs: { x: top.x - side / 2, y },
    fat: { x: top.x + side / 2, y },
  };
}

export const pointAt = (t: Triangle, s: Split): Point => ({
  x: s.carbs * t.carbs.x + s.protein * t.protein.x + s.fat * t.fat.x,
  y: s.carbs * t.carbs.y + s.protein * t.protein.y + s.fat * t.fat.y,
});

/** Water or salt has no macros: in the middle. */
export function splitOf(food: PantryFood): Split {
  const third = 1 / 3;
  return food.macroKcal
    ? energySplit(macrosOf(food))
    : { carbs: third, protein: third, fat: third };
}

export type Dot = Point & {
  food: PantryFood;
  /** Its exact place, before the others pushed it. */
  from: Point;
  radius: number;
};

const clamp = (n: number, low: number, high: number) =>
  Math.min(high, Math.max(low, n));

/** One dot per food, the larger the more kcal. They push each other so none is hidden. */
export function placeFoods(foods: PantryFood[], t: Triangle): Dot[] {
  const dots = foods.map((food): Dot => {
    const from = pointAt(t, splitOf(food));
    const radius = 3.2 + 8.3 * Math.sqrt(clamp(food.kcal100g, 0, 900) / 900);
    return { food, from, radius, ...from };
  });
  const height = t.carbs.y - t.protein.y;
  for (let round = 0; round < 70; round++) {
    dots.forEach((a, i) => {
      for (const b of dots.slice(i + 1)) {
        const room = a.radius + b.radius + 1.2;
        let [dx, dy] = [b.x - a.x, b.y - a.y];
        let distance = Math.hypot(dx, dy);
        if (distance >= room) continue;
        if (distance < 0.01) [dx, dy, distance] = [1, 0.5, 1.12];
        const push = (room - distance) / 2 / distance;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    });
    for (const dot of dots) {
      dot.x += (dot.from.x - dot.x) * 0.06;
      dot.y = clamp(
        dot.y + (dot.from.y - dot.y) * 0.06,
        t.protein.y,
        t.carbs.y,
      );
      const inset =
        (((t.carbs.y - dot.y) / height) * (t.fat.x - t.carbs.x)) / 2;
      dot.x = clamp(dot.x, t.carbs.x + inset, t.fat.x - inset);
    }
  }
  return dots;
}

/** The dots whose name is written: the most used, as long as no two names touch. */
export function namedDots(dots: Dot[], t: Triangle) {
  const named: (Point & { food: PantryFood; name: string; isLeft: boolean })[] =
    [];
  for (const { food, x, y, radius } of dots.toSorted(
    (a, b) => b.food.recipes.length - a.food.recipes.length,
  )) {
    if (named.length === 7) break;
    const isLeft = x >= t.fat.x - 70;
    const name =
      food.name.length <= 14 ? food.name : food.name.split(/[ ,]/)[0]!;
    if (named.some((n) => Math.abs(n.y - y) < 18 && Math.abs(n.x - x) < 110))
      continue;
    named.push({
      food,
      name,
      isLeft,
      x: x + (radius + 5) * (isLeft ? -1 : 1),
      y: y + 4,
    });
  }
  return named;
}
