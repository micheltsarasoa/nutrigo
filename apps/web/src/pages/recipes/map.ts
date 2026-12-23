import type { LibraryRecipe } from "./library.ts";

/** The drawing's size, and the room for its axes. */
export const MAP = { width: 640, height: 286 };
const SIDE = { left: 40, right: 12, top: 12, bottom: 32 };
/** Two dishes closer than this push each other. */
const GAP = 30;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);
const roundUp = (value: number, step: number) => Math.ceil(value / step) * step;

/** Where a number of kcal and of grams of protein goes on the map. */
export function scaleOf(recipes: LibraryRecipe[]) {
  const max = (values: number[], least: number, step: number) =>
    Math.max(least, ...values.map((value) => roundUp(value, step)));
  const maxKcal = max(
    recipes.map((r) => r.kcalPerServing),
    700,
    100,
  );
  const maxProtein = max(
    recipes.map((r) => r.proteinPerServing ?? 0),
    50,
    10,
  );
  const { left, right, top, bottom } = SIDE;
  return {
    maxKcal,
    maxProtein,
    x: (kcal: number) => left + (kcal / maxKcal) * (MAP.width - left - right),
    y: (protein: number) =>
      MAP.height -
      bottom -
      (protein / maxProtein) * (MAP.height - top - bottom),
  };
}
export type Scale = ReturnType<typeof scaleOf>;

/** Each dish at its place, then moved a little so none hides another. `from` is its true place. */
export function placeDishes(recipes: LibraryRecipe[], scale: Scale) {
  const dots = recipes.map((recipe) => {
    const from = {
      x: scale.x(recipe.kcalPerServing),
      y: scale.y(recipe.proteinPerServing ?? 0),
    };
    return { recipe, from, ...from };
  });
  for (let pass = 0; pass < 80; pass++) {
    dots.forEach((a, i) => {
      for (const b of dots.slice(i + 1)) {
        let [dx, dy] = [b.x - a.x, b.y - a.y];
        let distance = Math.hypot(dx, dy);
        if (distance >= GAP) continue;
        if (distance < 0.01) [dx, dy, distance] = [1, 0.6, 1.17];
        const push = (GAP - distance) / 2 / distance;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    });
    const edge = GAP / 2;
    for (const dot of dots) {
      dot.x += (dot.from.x - dot.x) * 0.05;
      dot.y += (dot.from.y - dot.y) * 0.05;
      dot.x = clamp(dot.x, SIDE.left + edge, MAP.width - SIDE.right - edge);
      dot.y = clamp(dot.y, SIDE.top + edge, MAP.height - SIDE.bottom - edge);
    }
  }
  return dots;
}
