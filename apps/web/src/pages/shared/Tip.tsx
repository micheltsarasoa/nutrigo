import type { Macros, Targets } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import styles from "./Tip.module.css";

const MACROS = [
  { key: "carbs", label: "Carbs" },
  { key: "protein", label: "Protein" },
  { key: "fat", label: "Fat" },
] as const;

type Props = {
  nutrition: Macros;
  targets: Targets | null | undefined;
  /** At the end of the line, from the grams and their goal. */
  text: (grams: number, goal: number | null | undefined) => string;
};

/** The three macros of a tooltip, each with its bar towards the goal. */
export const TipMacros = ({ nutrition, targets, text }: Props) =>
  MACROS.map(({ key, label }) => {
    const goal = targets?.[key];
    const share = goal ? Math.min(nutrition[key] / goal, 1) * 100 : 0;
    return (
      <div
        key={key}
        className={styles.tipM}
        style={{ "--c": `var(--${key})` } as CSSProperties}
      >
        <span>{label}</span>
        <i>
          <s style={{ width: `${share}%` }} />
        </i>
        <em>{text(nutrition[key], goal)}</em>
      </div>
    );
  });
