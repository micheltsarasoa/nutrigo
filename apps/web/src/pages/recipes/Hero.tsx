import type { MealType, Targets } from "@nutrigo/shared";
import type { ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { navigate } from "../../router.ts";
import ui from "../../shell/ui.module.css";
import { Count } from "../shared/Count.tsx";
import { percent } from "../shared/day.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import hero from "../shared/hero.module.css";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { plural } from "../shared/plural.ts";
import { Rich } from "../shared/Rich.tsx";
import { type Advice, isSweet, libraryAdvice } from "./advice.ts";
import styles from "./Hero.module.css";
import { inOrder, type LibraryRecipe, planned, TAGS, when } from "./library.ts";
import { MacroMap } from "./MacroMap.tsx";

type Props = {
  recipes: LibraryRecipe[];
  shownIds: ReadonlySet<number>;
  openId: number | null;
  today: string;
  weekNumber: number;
  targets: Targets | null | undefined;
  meal: MealType | null;
  onMeal: (meal: MealType | null) => void;
  onOpen: (id: number) => void;
  onAdvice: (action: Advice["action"]) => void;
};

/** The green card: the map of the recipes, their figures and the next meals. */
export function Hero({
  recipes,
  today,
  weekNumber,
  targets,
  onAdvice,
  ...map
}: Props) {
  const number = useNumber();
  const count = recipes.length;
  const average =
    recipes.reduce((sum, r) => sum + r.kcalPerServing, 0) / (count || 1);
  const next = inOrder(recipes.flatMap(({ uses }) => planned(uses)));
  const advice = libraryAdvice(recipes);
  return (
    <section
      className={styles.rhero}
      data-surface="hero"
      aria-labelledby="hero-title"
    >
      <div
        className={`${hero.heroAura} ${styles.heroAura}`}
        aria-hidden="true"
      />
      <MacroMap recipes={recipes} {...map} />
      <div className={styles.rheroBody}>
        <div>
          <p className={hero.eyebrow}>Your library · Week {weekNumber}</p>
          <h2 className={hero.heroTitle} id="hero-title">
            {count
              ? `${recipes.filter(isSweet).length} of ${plural(count, "recipe")} hit the sweet spot`
              : "An empty shelf, for now"}
          </h2>
        </div>
        <dl className={`${hero.kpis} ${styles.kpis}`}>
          <Kpi
            label="Recipes"
            note={plural(
              recipes.filter((r) => r.favourite).length,
              "favourite",
            )}
          >
            <Count value={count} />
          </Kpi>
          <Kpi
            label="Avg / serving"
            unit="kcal"
            note={
              !count
                ? "no recipes"
                : targets
                  ? `${percent(average, targets.kcal)} of the day`
                  : "all recipes"
            }
          >
            <Count value={average} />
          </Kpi>
          <Kpi
            label={
              <>
                <i className={styles.sw} />
                High protein
              </>
            }
            note="≥ 25% energy"
          >
            <Count value={recipes.filter(TAGS.protein.has).length} />
          </Kpi>
          <Kpi label="Planned" unit="meals" note="left this week">
            <Count value={next.length} />
          </Kpi>
        </dl>
        <div className={styles.upnext}>
          <div className={styles.upnextH}>
            <span>Up next from your plan</span>
            <button
              type="button"
              className={`${ui.linkSm} ${styles.linkSm}`}
              onClick={() => navigate("/plan")}
            >
              Open the plan
            </button>
          </div>
          <div className={styles.upnext}>
            {next.slice(0, 3).map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`${styles.upn} ${MEAL_COLOUR[entry.slot]}`}
                onClick={() => map.onOpen(entry.recipeId!)}
              >
                <span className={styles.upnArt}>
                  <DishDrawing drawing={entry.drawing} meal={entry.slot} />
                </span>
                <span className={styles.upnTxt}>
                  <b>{entry.recipeName}</b>
                  <small>
                    {plural(entry.servings, "serving")} ·{" "}
                    {number(Math.round(entry.kcalPerServing * entry.servings))}{" "}
                    kcal
                  </small>
                </span>
                <span className={styles.upnWhen}>{when(entry, today)}</span>
              </button>
            ))}
            {!next.length && (
              <p className={`${styles.upn} ${styles.upnEmpty}`}>
                Nothing left to cook this week.
              </p>
            )}
          </div>
        </div>
        <div className={`${hero.insight} ${styles.insight}`}>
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

type KpiProps = {
  label: ReactNode;
  unit?: string;
  note: string;
  children: ReactNode;
};

const Kpi = ({ label, unit, note, children }: KpiProps) => (
  <div className={`${hero.kpi} ${styles.kpi}`}>
    <dt>{label}</dt>
    <dd>
      <b>{children}</b>
      {unit && <span>{unit}</span>}
      <small>{note}</small>
    </dd>
  </div>
);
