import {
  healthRules,
  type Nutrition,
  type RecipeDetail,
  type Targets,
} from "@nutrigo/shared";
import { useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { Count } from "../shared/Count.tsx";
import form from "../shared/Dialog.module.css";
import nutrition from "../shared/Nutrition.module.css";
import { Donut, GoalBars } from "../shared/Nutrition.tsx";
import panel from "../shared/Panel.module.css";
import { Section } from "../shared/Panel.tsx";
import { plural } from "../shared/plural.ts";
import { HealthRing } from "./bits.tsx";
import styles from "./PanelNutrition.module.css";
import { useGrams } from "../shared/use-grams.ts";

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
        className={nutrition.nutri}
        data-surface="hero"
        aria-labelledby="nutrition-title"
      >
        <div className={`${panel.secH} ${nutrition.secH}`}>
          <h3 id="nutrition-title">Nutrition</h3>
          <span className={nutrition.nutriBasis}>
            {isWhole
              ? `whole batch · ${plural(servings, "serving")}`
              : `per serving · makes ${recipe.servings}`}
          </span>
        </div>
        <div
          className={`${form.seg} ${nutrition.seg}`}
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
        <Donut
          nutrition={shown}
          middle={<Count value={shown.kcal} />}
          unit="kcal"
          note={(share) => ` · ${share}`}
        />
      </section>
      {targets && (
        <Section
          title="Of your daily goal"
          side={
            <small className={panel.muted}>
              {isWhole ? "whole batch" : "one serving"}
            </small>
          }
        >
          <GoalBars nutrition={shown} targets={targets} hasGoal />
        </Section>
      )}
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
      <dl className={nutrition.facts}>
        {FACTS.map(({ key, name, unit, ...fact }) => (
          <div key={key} className={"isPart" in fact ? nutrition.sub : ""}>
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
