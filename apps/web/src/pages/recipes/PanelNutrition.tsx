import {
  healthRules,
  type Nutrition,
  type RecipeDetail,
  type Targets,
} from "@nutrigo/shared";
import { type CSSProperties, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { Arc } from "../shared/Arc.tsx";
import { Count } from "../shared/Count.tsx";
import { energySplit, percent } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { plural } from "../shared/plural.ts";
import { HealthRing, MACROS } from "./bits.tsx";
import styles from "./PanelNutrition.module.css";
import panel from "./RecipePanel.module.css";
import { Section } from "./Section.tsx";
import { useGrams } from "./use-grams.ts";

type Props = {
  recipe: RecipeDetail;
  /** Of its ingredients. */
  categories: string[];
  servings: number;
  targets: Targets | null | undefined;
};

/** The right column of the panel: what a serving, or the whole recipe, brings. */
export function PanelNutrition({
  recipe,
  categories,
  servings,
  targets,
}: Props) {
  const [isWhole, setWhole] = useState(false);
  const perServing = recipe.nutritionPerServing;
  const shown = times(perServing, isWhole ? servings : 1);
  return (
    <aside className={panel.shSide} aria-label="Nutrition">
      <section
        className={styles.nutri}
        data-surface="hero"
        aria-labelledby="nutrition-title"
      >
        <div className={`${panel.secH} ${styles.secH}`}>
          <h3 id="nutrition-title">Nutrition</h3>
          <span className={styles.nutriBasis}>
            {isWhole
              ? `whole batch · ${plural(servings, "serving")}`
              : `per serving · makes ${recipe.servings}`}
          </span>
        </div>
        <div
          className={`${form.seg} ${styles.seg}`}
          role="group"
          aria-label="Nutrition basis"
        >
          {[false, true].map((whole) => (
            <button
              key={String(whole)}
              type="button"
              aria-pressed={isWhole === whole}
              onClick={() => setWhole(whole)}
            >
              {whole ? "Whole recipe" : "Per serving"}
            </button>
          ))}
        </div>
        <Donut shown={shown} />
      </section>
      {targets && <Goals shown={shown} isWhole={isWhole} targets={targets} />}
      <Facts
        shown={shown}
        basis={isWhole ? plural(servings, "serving") : "per serving"}
      />
      <Health
        score={recipe.healthScore}
        rules={healthRules(perServing, categories)}
      />
    </aside>
  );
}

const times = (n: Nutrition, by: number) =>
  Object.fromEntries(
    Object.entries(n).map(([key, value]) => [key, value * by]),
  ) as Nutrition;

/** Between two parts of the ring, in %. */
const GAP = 1.2;
const RING = { carbs: styles.dnC, protein: styles.dnP, fat: styles.dnF };

function Donut({ shown }: { shown: Nutrition }) {
  const grams = useGrams();
  const split = energySplit(shown);
  const start = {
    carbs: 0,
    protein: split.carbs * 100,
    fat: (split.carbs + split.protein) * 100,
  };
  return (
    <div className={styles.donut}>
      <div className={styles.donutSvg}>
        <svg viewBox="0 0 132 132" aria-hidden="true">
          <circle className={styles.oTrk} cx="66" cy="66" r="56" />
          {MACROS.map(({ key }) => (
            <Arc
              key={key}
              className={RING[key]!}
              centre={66}
              radius={56}
              start={start[key]}
              length={split[key] * 100 - GAP}
            />
          ))}
        </svg>
        <div className={styles.donutMid}>
          <b>
            <Count value={shown.kcal} />
          </b>
          <small>kcal</small>
        </div>
      </div>
      <div className={styles.nleg}>
        {MACROS.map(({ key, name }) => (
          <div
            key={key}
            style={
              {
                "--c": key === "fat" ? "var(--hero-fat)" : `var(--${key})`,
              } as CSSProperties
            }
          >
            <i />
            <span>
              {name}
              <em> · {percent(split[key], 1)}</em>
            </span>
            <b>{grams(shown[key])} g</b>
          </div>
        ))}
      </div>
    </div>
  );
}

const GOALS = [
  { key: "kcal", name: "Energy", unit: "kcal" },
  { key: "carbs", name: "Carbs", unit: "g" },
  { key: "protein", name: "Protein", unit: "g" },
  { key: "fat", name: "Fat", unit: "g" },
] as const;

type GoalsProps = { shown: Nutrition; isWhole: boolean; targets: Targets };

function Goals({ shown, isWhole, targets }: GoalsProps) {
  const number = useNumber();
  const grams = useGrams();
  return (
    <Section
      title="Of your daily goal"
      side={
        <small className={panel.muted}>
          {isWhole ? "whole batch" : "one serving"}
        </small>
      }
    >
      <div className={styles.gbars}>
        {GOALS.map(({ key, name, unit }) => {
          const goal = targets[key];
          if (!goal) return null;
          return (
            <div
              key={key}
              className={`${styles.gbar} ${shown[key] > goal * 1.05 ? styles.isOver : ""}`}
              style={{ "--c": `var(--${key})` } as CSSProperties}
            >
              <div className={styles.gbarTop}>
                <span>
                  {name}{" "}
                  <b>
                    {grams(shown[key])} {unit}
                  </b>{" "}
                  of {number(goal)}
                </span>
                <em>{percent(shown[key], goal)}</em>
              </div>
              <i>
                <s
                  style={{ width: percent(Math.min(shown[key], goal), goal) }}
                />
              </i>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

const FACTS = [
  { key: "kcal", name: "Energy", unit: "kcal" },
  { key: "carbs", name: "Carbohydrates", unit: "g" },
  { key: "sugars", name: "of which sugars", unit: "g", isPart: true },
  { key: "fibre", name: "Fibre", unit: "g" },
  { key: "protein", name: "Protein", unit: "g" },
  { key: "fat", name: "Fat", unit: "g" },
  { key: "sodiumMg", name: "Sodium", unit: "mg" },
] as const;

function Facts({ shown, basis }: { shown: Nutrition; basis: string }) {
  const grams = useGrams();
  return (
    <Section
      title="Nutrition facts"
      side={<small className={panel.muted}>{basis}</small>}
    >
      <dl className={styles.facts}>
        {FACTS.map(({ key, name, unit, ...fact }) => (
          <div key={key} className={"isPart" in fact ? styles.sub : ""}>
            <dt>{name}</dt>
            <dd>
              <b>
                {grams(shown[key])} {unit}
              </b>
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

export const verdict = (score: number) =>
  score >= 9
    ? "Excellent"
    : score >= 7
      ? "Good"
      : score >= 5
        ? "Fair"
        : "An occasional treat";

type HealthProps = { score: number; rules: ReturnType<typeof healthRules> };

const Health = ({ score, rules }: HealthProps) => (
  <Section title="Health score">
    <div className={styles.hsx}>
      <HealthRing score={score} className={styles.hs} />
      <p>
        <b>{verdict(score)}</b>
        Per serving. Starts at 5, then each rule adds or takes points.
      </p>
    </div>
    <Rules rules={rules} />
  </Section>
);

type RulesProps = {
  rules: ReturnType<typeof healthRules>;
  /** In the editor, on the green side. */
  onHero?: boolean;
};

/** What adds or takes points, met or not. */
export const Rules = ({ rules, onHero = false }: RulesProps) => (
  <ul className={`${styles.rules} ${onHero ? styles.onHero : ""}`}>
    {rules.map(({ label, points, applies }) => {
      const isPlus = points > 0;
      return (
        <li
          key={label}
          className={`${styles.rule} ${isPlus ? styles.isPlus : styles.isMinus} ${applies ? styles.isOn : ""}`}
        >
          <i>
            <Icon name={applies && isPlus ? "check" : "minus"} />
          </i>
          <span>{label}</span>
          <b>
            {isPlus ? "+" : "−"}
            {Math.abs(points)}
          </b>
        </li>
      );
    })}
  </ul>
);
