import {
  healthRules,
  healthScore,
  type Ingredient,
  type Targets,
} from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { useNumber } from "../../locale.tsx";
import { Count } from "../shared/Count.tsx";
import { energySplit, MEAL_NAMES, percent } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import hero from "../shared/hero.module.css";
import { plural } from "../shared/plural.ts";
import { Orbit } from "../shared/Preview.tsx";
import { MACROS } from "../shared/SplitBar.tsx";
import { HealthRing } from "./bits.tsx";
import { type Draft, numberOf, nutritionOf, servingsOf } from "./draft.ts";
import styles from "./Editor.module.css";
import { duration } from "./library.ts";
import { Rules, verdict } from "./PanelNutrition.tsx";
import { useGrams } from "../shared/use-grams.ts";

type Props = {
  draft: Draft;
  foods: Ingredient[];
  targets: Targets | null | undefined;
};

const MACRO_BOX = { carbs: form.pvmC, protein: form.pvmP, fat: form.pvmF };

/** The right side of the editor: what a serving brings, as the recipe is written. */
export function Live({ draft, foods, targets }: Props) {
  const grams = useGrams();
  const { perServing, parts } = nutritionOf(draft, foods);
  const categories = parts.map(({ food }) => food.category);
  const score = healthScore(perServing, categories);
  const split = energySplit(perServing);
  const minutes =
    (numberOf(draft.prepMin) || 0) + (numberOf(draft.cookMin) || 0);
  return (
    <aside
      className={styles.edLive}
      data-surface="hero"
      aria-label="Live nutrition"
      // It scrolls, so the keyboard must reach it.
      tabIndex={0}
    >
      <div className={styles.lvHead}>
        <span className={styles.lvArt} aria-hidden="true">
          <DishDrawing
            drawing={draft.drawing}
            meal={draft.mealTypes[0] ?? "dinner"}
          />
        </span>
        <div>
          <p className={hero.eyebrow}>Live preview</p>
          <p
            className={`${styles.lvName} ${draft.name.trim() ? "" : styles.isEmpty}`}
          >
            {draft.name.trim() || "Untitled recipe"}
          </p>
          <p className={styles.lvSub}>
            {[
              plural(servingsOf(draft), "serving"),
              minutes ? duration(minutes) : "no time set",
              draft.mealTypes.map((meal) => MEAL_NAMES[meal]).join(", ") ||
                "no meal type",
            ].join(" · ")}
          </p>
        </div>
      </div>
      <div className={styles.lvK}>
        <Orbit added={perServing} targets={targets ?? null} />
        <div className={`${form.pvHead} ${styles.pvHead}`}>
          <span className={form.pvKcal}>
            <Count value={perServing.kcal} />
          </span>
          <span className={form.pvKcalUnit}>kcal per serving</span>
          {targets && (
            <span className={form.pvmPct}>
              {percent(perServing.kcal, targets.kcal)} of the daily goal
            </span>
          )}
        </div>
      </div>
      <div className={`${form.pvMacros} ${styles.pvMacros}`}>
        {MACROS.map(({ key, name }) => (
          <div key={key} className={`${form.pvm} ${MACRO_BOX[key]}`}>
            <div className={form.pvmTop}>
              <i />
              {name}
              <b>{grams(perServing[key])} g</b>
            </div>
            <div className={form.pvmBar}>
              <i style={{ width: percent(split[key], 1) }} />
            </div>
            <span className={form.pvmPct}>
              {parts.length ? `${percent(split[key], 1)} of energy` : "–"}
            </span>
          </div>
        ))}
      </div>
      <div className={styles.lvHs}>
        <HealthRing score={score} className={styles.hs} />
        <p>
          <b>
            Health {score} / 10 · {verdict(score)}
          </b>
          {parts.length
            ? "Per serving, live from the rules below."
            : "Add ingredients to score it."}
        </p>
      </div>
      <Rules rules={healthRules(perServing, categories)} onHero />
      <Sources parts={parts} />
    </aside>
  );
}

type SourcesProps = Pick<ReturnType<typeof nutritionOf>, "parts">;

/** Where the kcal come from: the four richest ingredients, then the others. */
function Sources({ parts }: SourcesProps) {
  const number = useNumber();
  const total = parts.reduce((sum, { kcal }) => sum + kcal, 0);
  const others = parts.slice(4);
  const strength = (i: number) =>
    ({ "--o": Math.max(0.22, 1 - i * 0.16) }) as CSSProperties;
  const legend = [
    ...parts.slice(0, 4).map(({ food, kcal }) => ({ name: food.name, kcal })),
    ...(others.length
      ? [
          {
            name: plural(others.length, "other"),
            kcal: others.reduce((sum, { kcal }) => sum + kcal, 0),
          },
        ]
      : []),
  ];
  return (
    <div className={styles.kbar}>
      <div className={styles.kbarH}>
        <span>Where the kcal come from</span>
        <b>{number(Math.round(total))} kcal in all</b>
      </div>
      <div className={styles.kbarBar}>
        {parts.map(({ key, food, kcal }, i) => (
          <i
            key={key}
            style={{
              ...strength(i),
              flex: `0 0 calc(${(kcal / (total || 1)) * 100}% - 2px)`,
            }}
            title={`${food.name}: ${number(Math.round(kcal))} kcal`}
          />
        ))}
      </div>
      <div className={styles.kbarLeg}>
        {legend.length ? (
          legend.map(({ name, kcal }, i) => (
            <div key={i} style={strength(i)}>
              <i />
              <span>{name}</span>
              <b>{percent(kcal, total || 1)}</b>
            </div>
          ))
        ) : (
          <p className={styles.lvEmpty}>
            Pick ingredients and quantities: their share of the energy shows
            here.
          </p>
        )}
      </div>
    </div>
  );
}
