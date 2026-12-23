import type { Macros, MealType } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { energySplit, MEAL_NAMES } from "../shared/day.ts";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import styles from "./bits.module.css";
import { useGrams } from "./use-grams.ts";

export const MACROS = [
  { key: "carbs", name: "Carbs", letter: "C", className: styles.c },
  { key: "protein", name: "Protein", letter: "P", className: styles.p },
  { key: "fat", name: "Fat", letter: "F", className: styles.f },
] as const;

type RingProps = { score: number; className?: string };

/** The health score in a ring that fills up to 10. */
export const HealthRing = ({ score, className = "" }: RingProps) => (
  <span
    className={`${styles.hs} ${score < 6 ? styles.isLow : ""} ${className}`}
    style={{ "--v": score } as CSSProperties}
    title={`Health score ${score} / 10`}
  >
    <b>{score}</b>
  </span>
);

/** Where the energy comes from: a bar in three colours. */
export function SplitBar({ nutrition }: { nutrition: Macros }) {
  const split = energySplit(nutrition);
  return (
    <span className={styles.split} aria-hidden="true">
      {MACROS.map(({ key, className }) => (
        <i key={key} className={className} style={{ flex: split[key] * 100 }} />
      ))}
    </span>
  );
}

/** "C 47 g · P 24 g · F 4 g" */
export function MacroLine({ nutrition }: { nutrition: Macros }) {
  const grams = useGrams();
  return (
    <span className={styles.macs} aria-hidden="true">
      {MACROS.map(({ key, letter }) => (
        <span key={key} style={{ "--c": `var(--${key})` } as CSSProperties}>
          <i />
          {letter} <b>{grams(nutrition[key])}</b> g
        </span>
      ))}
    </span>
  );
}

export const MealTags = ({ meals }: { meals: MealType[] }) =>
  meals.map((meal) => (
    <span key={meal} className={`${styles.mtag} ${MEAL_COLOUR[meal]}`}>
      {MEAL_NAMES[meal]}
    </span>
  ));
