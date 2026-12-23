import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useEUR } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { Count } from "../shared/Count.tsx";
import { percent } from "../shared/day.ts";
import hero from "../shared/hero.module.css";
import { Kpi } from "../shared/Kpi.tsx";
import { plural } from "../shared/plural.ts";
import { Rich } from "../shared/Rich.tsx";
import { type Advice, pantryAdvice } from "./advice.ts";
import styles from "./Hero.module.css";
import { MacroTriangle } from "./MacroTriangle.tsx";
import {
  cheapProteins,
  median,
  type PantryFood,
  sortFoods,
  TAGS,
} from "./pantry.ts";

type Props = ComponentProps<typeof MacroTriangle> & {
  weekNumber: number;
  /** The dot pointed at: its lines light up too. */
  pointedDot: number | null;
  /** A line is pointed at: its dot lights up. */
  onLine: (id: number | null) => void;
  onAdvice: (action: Advice["action"]) => void;
};

/** The green card: the triangle of the ingredients, their figures and two rankings. */
export function Hero({
  foods,
  weekNumber,
  onAdvice,
  pointedDot,
  onLine,
  ...triangle
}: Props) {
  const money = useEUR();
  const count = foods.length;
  const unused = foods.filter(TAGS.unused.has).length;
  const off = foods.filter(TAGS.check.has).length;
  const mostUsed = sortFoods(foods, { key: "used", isDown: true }).slice(0, 4);
  const cheapest = cheapProteins(foods).slice(0, 4);
  const maxUses = mostUsed[0]?.recipes.length || 1;
  const advice = pantryAdvice(foods, mostUsed[0]);
  const points = (id: number) => ({
    onPointerEnter: () => onLine(id),
    onPointerLeave: () => onLine(null),
    onFocus: () => onLine(id),
    onBlur: () => onLine(null),
  });
  const row = (food: PantryFood, value: ReactNode, share: string) => (
    <button
      key={food.id}
      type="button"
      className={`${styles.brow} ${food.id === pointedDot ? styles.isHl : ""}`}
      onClick={() => triangle.onOpen(food.id)}
      onKeyDown={(event) => triangle.onKey(event, food)}
      {...points(food.id)}
    >
      <FoodThumb category={food.category} size="xs" />
      <b>{food.name}</b>
      <em>{value}</em>
      <s>
        <i style={{ width: share }} />
      </s>
    </button>
  );
  return (
    <section
      className={`${hero.rhero} ${styles.ihero}`}
      data-surface="hero"
      aria-labelledby="hero-title"
    >
      <div className={hero.heroAura} aria-hidden="true" />
      <MacroTriangle foods={foods} {...triangle} />
      <div className={hero.rheroBody}>
        <div>
          <p className={hero.eyebrow}>Your pantry · Week {weekNumber}</p>
          <h2 className={hero.heroTitle} id="hero-title">
            {!count
              ? "An empty pantry, for now"
              : cheapest[0]
                ? `${plural(count, "ingredient")}. ${cheapest[0].name} is your cheapest protein.`
                : `${plural(count, "ingredient")} in your pantry`}
          </h2>
        </div>
        <dl className={hero.kpis}>
          <Kpi
            label="Ingredients"
            note={`${foods.filter(TAGS.imported.has).length} imported`}
          >
            <Count value={count} />
          </Kpi>
          <Kpi
            label={
              <>
                <i className={`${hero.sw} ${styles.swKcal}`} />
                In recipes
              </>
            }
            note={unused ? `${unused} unused` : "all in use"}
          >
            <Count value={count - unused} />
          </Kpi>
          <Kpi label="Median" unit="kcal" note="per 100 g">
            <Count value={median(foods.map((food) => food.kcal100g))} />
          </Kpi>
          <Kpi
            label={
              <>
                <i className={`${hero.sw} ${styles.swCarbs}`} />
                kcal check
              </>
            }
            note={off ? "kcal ≠ macros" : "all consistent"}
          >
            <Count value={off} />
          </Kpi>
        </dl>
        <div className={styles.boards}>
          <Board
            title="Most used"
            unit="in recipes"
            empty="No ingredients yet."
          >
            {mostUsed.map((food) =>
              row(
                food,
                food.recipes.length,
                percent(food.recipes.length, maxUses),
              ),
            )}
          </Board>
          <Board
            title="Cheapest protein"
            unit="€ per 10 g"
            empty="Add prices to see this."
            colour="var(--protein)"
          >
            {cheapest.map((food) =>
              row(
                food,
                money(Math.round(food.proteinCost!)),
                percent(cheapest[0]!.proteinCost!, food.proteinCost!),
              ),
            )}
          </Board>
        </div>
        <div className={hero.insight}>
          <span className={hero.insightIc} aria-hidden="true">
            <Icon name="spark" />
          </span>
          <p key={advice.text} className={hero.insightText}>
            <Rich text={advice.text} />
          </p>
          <button
            type="button"
            className={hero.insightBtn}
            onClick={() => onAdvice(advice.action)}
          >
            {advice.button}
          </button>
        </div>
      </div>
    </section>
  );
}

type BoardProps = {
  title: string;
  unit: string;
  /** Instead of the rows, when there are none. */
  empty: string;
  /** Of the bars. */
  colour?: string;
  children: ReactNode[];
};

const Board = ({ title, unit, empty, colour, children }: BoardProps) => (
  <div className={styles.board} style={{ "--c": colour } as CSSProperties}>
    <div className={styles.boardH}>
      <span>{title}</span>
      <b>{unit}</b>
    </div>
    <div className={styles.board}>
      {children.length ? children : <p className={styles.upnEmpty}>{empty}</p>}
    </div>
  </div>
);
