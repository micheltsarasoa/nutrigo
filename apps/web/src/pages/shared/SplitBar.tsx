import type { Macros } from "@nutrigo/shared";
import { energySplit } from "./day.ts";
import styles from "./SplitBar.module.css";

export const MACROS = [
  { key: "carbs", name: "Carbs", letter: "C", className: styles.c },
  { key: "protein", name: "Protein", letter: "P", className: styles.p },
  { key: "fat", name: "Fat", letter: "F", className: styles.f },
] as const;

type Props = { nutrition: Omit<Macros, "kcal">; className?: string };

/** Where the energy comes from: a bar in three colours. */
export function SplitBar({ nutrition, className = "" }: Props) {
  const split = energySplit(nutrition);
  return (
    <span className={`${styles.split} ${className}`} aria-hidden="true">
      {MACROS.map(({ key, className }) => (
        <i key={key} className={className} style={{ flex: split[key] * 100 }} />
      ))}
    </span>
  );
}
