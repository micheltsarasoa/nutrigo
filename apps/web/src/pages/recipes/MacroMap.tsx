import { MealType, RECIPE_SWEET_SPOT, type Targets } from "@nutrigo/shared";
import { type CSSProperties, type KeyboardEvent, useState } from "react";
import { useNumber } from "../../locale.tsx";
import { MEAL_NAMES } from "../shared/day.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import hero from "../shared/hero.module.css";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { DishTip } from "./DishTip.tsx";
import type { LibraryRecipe } from "./library.ts";
import styles from "./MacroMap.module.css";
import { MAP, placeDishes, type Scale, scaleOf } from "./map.ts";

type Props = {
  recipes: LibraryRecipe[];
  /** The ones the filters keep. The others fade. */
  shownIds: ReadonlySet<number>;
  openId: number | null;
  /** The one whose card is pointed at. */
  litId: number | null;
  targets: Targets | null | undefined;
  meal: MealType | null;
  onMeal: (meal: MealType | null) => void;
  onOpen: (id: number) => void;
  /** The dish pointed at, to light up its card. */
  onPoint: (id: number | null) => void;
  onKey: (event: KeyboardEvent, recipe: LibraryRecipe) => void;
};

/** Every recipe by its calories and protein. */
export function MacroMap({
  recipes,
  shownIds,
  openId,
  litId,
  targets,
  meal,
  onMeal,
  onOpen,
  onPoint,
  onKey,
}: Props) {
  const number = useNumber();
  const scale = scaleOf(recipes);
  const [tip, setTip] = useState<{
    recipe: LibraryRecipe;
    anchor: Element;
  } | null>(null);
  function point(recipe: LibraryRecipe | null, anchor?: Element) {
    setTip(recipe && { recipe, anchor: anchor! });
    onPoint(recipe?.id ?? null);
  }
  function open(id: number) {
    point(null);
    onOpen(id);
  }
  return (
    <div className={styles.map}>
      <div className={styles.mapHead}>
        <p className={hero.eyebrow}>Macro map · kcal vs protein per serving</p>
        <div
          className={styles.mlegend}
          role="group"
          aria-label="Show one meal type"
        >
          {MealType.options.map((option) => (
            <button
              key={option}
              type="button"
              className={MEAL_COLOUR[option]}
              aria-pressed={meal === option}
              onClick={() => onMeal(meal === option ? null : option)}
            >
              <i aria-hidden="true" />
              {MEAL_NAMES[option]}
            </button>
          ))}
        </div>
      </div>
      <svg
        viewBox={`0 0 ${MAP.width} ${MAP.height}`}
        role="group"
        aria-label="Every recipe by calories and protein per serving"
      >
        <Frame scale={scale} />
        {placeDishes(recipes, scale).map(({ recipe, from, x, y }, i) => {
          const [dx, dy] = [from.x - x, from.y - y];
          const kcal = number(Math.round(recipe.kcalPerServing));
          const protein = number(Math.round(recipe.proteinPerServing ?? 0));
          return (
            <g
              key={recipe.id}
              className={`${styles.mmDot} ${MEAL_COLOUR[recipe.mealTypes[0]!]} ${shownIds.has(recipe.id) ? "" : styles.isDim} ${recipe.id === openId ? styles.isOpen : ""} ${recipe.id === litId ? styles.isHl : ""}`}
              role="button"
              tabIndex={0}
              aria-label={`${recipe.name}: ${kcal} kcal, ${protein} g protein per serving`}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              onClick={() => open(recipe.id)}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key === "Escape") return point(null);
                if (event.key !== "Enter" && event.key !== " ")
                  return onKey(event, recipe);
                event.preventDefault();
                open(recipe.id);
              }}
              onPointerEnter={(event) => point(recipe, event.currentTarget)}
              onPointerLeave={() => point(null)}
              onFocus={(event) => point(recipe, event.currentTarget)}
              onBlur={() => point(null)}
            >
              {Math.hypot(dx, dy) > 7 && (
                <>
                  <line x1={dx} y1={dy} className={styles.mmLead} />
                  <circle cx={dx} cy={dy} r="2" className={styles.mmTrue} />
                </>
              )}
              <g className={styles.mmIn} style={{ "--i": i } as CSSProperties}>
                <circle className={styles.mmHalo} r="16.5" />
                <svg x="-15" y="-15" width="30" height="30">
                  <DishDrawing
                    drawing={recipe.drawing}
                    meal={recipe.mealTypes[0]!}
                  />
                </svg>
              </g>
            </g>
          );
        })}
      </svg>
      {tip && <DishTip key={tip.recipe.id} {...tip} targets={targets} />}
      <div className={styles.mapFoot} aria-hidden="true">
        <span>
          <i />
          Sweet spot: 300 to 700 kcal and 20 g protein or more (+3 health)
        </span>
        <span>
          <i className={styles.r} />
          Share of energy from protein
        </span>
      </div>
    </div>
  );
}

const steps = (max: number, step: number) =>
  Array.from({ length: max / step + 1 }, (_, i) => i * step);

/** The sweet spot, the grid, its figures and the lines of the protein share. */
function Frame({ scale: { maxKcal, maxProtein, x, y } }: { scale: Scale }) {
  const { minKcal, minProtein } = RECIPE_SWEET_SPOT;
  const [left, right] = [x(0), x(maxKcal)];
  const [top, bottom] = [y(maxProtein), y(0)];
  const sweet = x(minKcal);
  return (
    <g aria-hidden="true">
      <rect
        className={styles.mmSweet}
        x={sweet}
        y={top}
        width={x(RECIPE_SWEET_SPOT.maxKcal) - sweet}
        height={y(minProtein) - top}
        rx="10"
      />
      <text className={styles.mmSweetLbl} x={sweet + 10} y={top + 17}>
        Sweet spot
      </text>
      {steps(maxKcal, 100).map((kcal) => (
        <g key={kcal}>
          <line
            className={styles.mmGrid}
            x1={x(kcal)}
            x2={x(kcal)}
            y1={top}
            y2={bottom}
          />
          <text
            className={styles.mmAxis}
            x={x(kcal)}
            y={bottom + 16}
            textAnchor="middle"
          >
            {kcal}
          </text>
        </g>
      ))}
      {steps(maxProtein, 10).map((protein) => (
        <g key={protein}>
          <line
            className={styles.mmGrid}
            x1={left}
            x2={right}
            y1={y(protein)}
            y2={y(protein)}
          />
          <text
            className={styles.mmAxis}
            x={left - 8}
            y={y(protein) + 4}
            textAnchor="end"
          >
            {protein}
          </text>
        </g>
      ))}
      {[0.15, 0.25, 0.35].map((share) => {
        const kcal = Math.min(maxKcal, (4 * maxProtein) / share);
        const [dx, dy] = [x(kcal) - left, y((share * kcal) / 4) - bottom];
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <g key={share}>
            <line
              className={styles.mmRay}
              x1={left}
              y1={bottom}
              x2={left + dx}
              y2={bottom + dy}
            />
            <text
              className={styles.mmRayLbl}
              transform={`translate(${left + dx * 0.985} ${bottom + dy * 0.985}) rotate(${angle})`}
              dy="-5"
              textAnchor="end"
            >
              {Math.round(share * 100)} % protein
            </text>
          </g>
        );
      })}
      <text
        className={styles.mmTitle}
        x={right}
        y={MAP.height - 1}
        textAnchor="end"
      >
        kcal per serving →
      </text>
      <text className={styles.mmTitle} x={left + 8} y={top + 14}>
        ↑ protein, g
      </text>
    </g>
  );
}
