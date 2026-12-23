import { Category } from "@nutrigo/shared";
import { type CSSProperties, type KeyboardEvent, useMemo } from "react";
import { useNumber } from "../../locale.tsx";
import { categoryInfo } from "../shared/categories.ts";
import { percent } from "../shared/day.ts";
import hero from "../shared/hero.module.css";
import styles from "./MacroTriangle.module.css";
import type { PantryFood } from "./pantry.ts";
import {
  namedDots,
  placeFoods,
  type Point,
  pointAt,
  splitOf,
  triangle,
} from "./triangle.ts";

type Props = {
  foods: PantryFood[];
  /** The ones the filters keep. The others fade. */
  shownIds: ReadonlySet<number>;
  selected: ReadonlySet<number>;
  openId: number | null;
  category: Category | null;
  onCategory: (category: Category | null) => void;
  onOpen: (id: number) => void;
};

const SHAPE = triangle({ x: 280, y: 46 }, 400);

/** Every ingredient, placed by where its kcal come from. */
export function MacroTriangle({
  foods,
  shownIds,
  selected,
  openId,
  category,
  onCategory,
  onOpen,
}: Props) {
  const number = useNumber();
  const isShown = ({ food }: { food: PantryFood }) => shownIds.has(food.id);
  // Slow with many foods: only again when they change.
  const dots = useMemo(() => placeFoods(foods, SHAPE), [foods]);
  return (
    <div className={styles.tern}>
      <div className={hero.mapHead}>
        <p className={hero.eyebrow}>
          Macro triangle · where each ingredient’s kcal come from
        </p>
        <div
          className={styles.tlegend}
          role="group"
          aria-label="Show one category"
        >
          {Category.options.map((option) => {
            const { name, colour } = categoryInfo(option);
            return (
              <button
                key={option}
                type="button"
                className={colour}
                aria-pressed={category === option}
                onClick={() => onCategory(category === option ? null : option)}
              >
                <i aria-hidden="true" />
                {name}
              </button>
            );
          })}
        </div>
      </div>
      <svg
        viewBox="0 0 560 436"
        role="group"
        aria-label="Every ingredient by the share of its calories from carbs, protein and fat"
      >
        <Frame />
        {dots.map(({ food, from, x, y, radius }, i) => {
          const split = splitOf(food);
          const [dx, dy] = [from.x - x, from.y - y];
          return (
            <g
              key={food.id}
              className={[
                styles.tnDot,
                categoryInfo(food.category).colour,
                !shownIds.has(food.id) && styles.isDim,
                food.id === openId && styles.isOpen,
                selected.has(food.id) && styles.isSel,
              ]
                .filter(Boolean)
                .join(" ")}
              role="button"
              tabIndex={0}
              aria-label={`${food.name}: ${percent(split.carbs, 1)} of kcal from carbs, ${percent(split.protein, 1)} from protein, ${percent(split.fat, 1)} from fat; ${number(Math.round(food.kcal100g))} kcal per 100 g`}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              onClick={() => onOpen(food.id)}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onOpen(food.id);
              }}
            >
              {Math.hypot(dx, dy) > 5 && (
                <line className={styles.tnLead} x1={dx} y1={dy} />
              )}
              <circle
                className={`${styles.d} ${styles.isNew}`}
                r={radius.toFixed(1)}
                style={{ "--i": i } as CSSProperties}
              />
            </g>
          );
        })}
        <g aria-hidden="true">
          {namedDots(dots.filter(isShown), SHAPE).map(
            ({ food, name, isLeft, x, y }) => (
              <text
                key={food.id}
                className={styles.tnName}
                x={x}
                y={y}
                textAnchor={isLeft ? "end" : "start"}
              >
                {name}
              </text>
            ),
          )}
        </g>
      </svg>
      <div className={styles.ternFoot} aria-hidden="true">
        <span className={styles.sz}>
          {[7, 12, 18].map((size) => (
            <i key={size} style={{ width: size, height: size }} />
          ))}
          &nbsp;kcal per 100 g
        </span>
        <span>
          <i className={styles.zn} />
          Protein-rich: 40% of kcal or more
        </span>
      </div>
    </div>
  );
}

const at = (carbs: number, protein: number) =>
  pointAt(SHAPE, { carbs, protein, fat: 1 - carbs - protein });
const path = (...points: Point[]) =>
  `M${points.map(({ x, y }) => `${x} ${y}`).join("L")}`;

/** The triangle, its grid, and the protein-rich part. */
function Frame() {
  const { carbs, protein, fat } = SHAPE;
  const zone = at(0.3, 0.4);
  return (
    <g aria-hidden="true">
      <path className={styles.tnEdge} d={`${path(protein, carbs, fat)}Z`} />
      <path
        className={styles.tnZone}
        d={`${path(protein, at(0.6, 0.4), at(0, 0.4))}Z`}
      />
      {[0.2, 0.4, 0.6, 0.8].map((share) => {
        const rest = 1 - share;
        const label = `${Math.round(share * 100)} %`;
        const [ofProtein, ofCarbs, ofFat] = [
          at(rest, share),
          at(share, 0),
          at(0, rest),
        ];
        return (
          <g key={share}>
            <path
              className={styles.tnGrid}
              d={
                path(at(rest, share), at(0, share)) +
                path(at(share, rest), at(share, 0)) +
                path(at(rest, 0), at(0, rest))
              }
            />
            <text
              className={styles.tnTick}
              x={ofProtein.x - 8}
              y={ofProtein.y + 4}
              textAnchor="end"
              style={{ fill: "var(--protein)" }}
            >
              {label}
            </text>
            <text
              className={styles.tnTick}
              x={ofCarbs.x}
              y={ofCarbs.y + 16}
              textAnchor="middle"
              style={{ fill: "var(--carbs)" }}
            >
              {label}
            </text>
            <text
              className={styles.tnTick}
              x={ofFat.x + 8}
              y={ofFat.y + 4}
              style={{ fill: "var(--hero-fat)" }}
            >
              {label}
            </text>
          </g>
        );
      })}
      <g textAnchor="middle">
        <text
          className={`${styles.tnVx} ${styles.p}`}
          x={protein.x}
          y={protein.y - 16}
        >
          Protein
        </text>
        <text
          className={`${styles.tnVx} ${styles.c}`}
          x={carbs.x - 4}
          y={carbs.y + 34}
        >
          Carbs
        </text>
        <text
          className={`${styles.tnVx} ${styles.f}`}
          x={fat.x + 4}
          y={fat.y + 34}
        >
          Fat
        </text>
        <text className={styles.tnZoneLbl} x={zone.x} y={zone.y - 8}>
          Protein-rich
        </text>
      </g>
    </g>
  );
}
