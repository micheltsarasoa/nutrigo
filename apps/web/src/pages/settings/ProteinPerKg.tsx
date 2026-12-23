import type { Targets } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useLocale, useNumber } from "../../locale.tsx";
import editor from "../shared/Editor.module.css";
import { Field } from "../shared/Editor.tsx";
import tools from "../shared/ListTools.module.css";
import { numberOf } from "../shared/number-of.ts";
import type { Values } from "./draft.ts";
import { PageCard } from "./PageCard.tsx";
import styles from "./Protein.module.css";

/** Grams of protein per kg of body weight, from low to very high. */
const ZONES = [
  { to: 0.8, name: "Below the baseline", colour: "var(--pz-low)" },
  { to: 1.2, name: "Baseline", colour: "var(--pz-base)" },
  { to: 1.6, name: "Active", colour: "var(--pz-act)" },
  { to: 2.2, name: "Strength or cutting", colour: "var(--pz-hi)" },
  { to: 2.8, name: "Very high", colour: "var(--pz-max)" },
];
const SCALE = { min: 0.4, max: 2.8 };
const place = (perKg: number) =>
  `${Math.min(Math.max((perKg - SCALE.min) / (SCALE.max - SCALE.min), 0), 1) * 100}%`;

/** NaN when it can't be a body weight. */
export function weightOf(text: string) {
  const weight = numberOf(text);
  return weight >= 30 && weight <= 300 ? weight : NaN;
}

type Props = {
  /** As typed. It is never saved. */
  weight: string;
  onWeight: (text: string) => void;
  values: Values;
  saved: Targets | null;
  /** Null when the protein can't change now. */
  onProtein: ((grams: number, perKg: string) => void) | null;
};

export function ProteinPerKg({
  weight: text,
  onWeight,
  values: { protein },
  saved,
  onProtein,
}: Props) {
  const locale = useLocale();
  const number = useNumber();
  const fine = (n: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
  const weight = weightOf(text);
  const perKg = protein / weight;
  const isKnown = Number.isFinite(perKg);
  const before = saved?.protein;
  const hasChanged = before != null && Math.round(protein) !== before;
  const problem =
    !text.trim() || weight
      ? undefined
      : Number.isNaN(numberOf(text))
        ? "Numbers only, like 72."
        : "Between 30 and 300 kg.";
  return (
    <PageCard
      icon="weight"
      title="Protein per kg"
      sub="Optional helper. Your weight is used here only, never saved."
    >
      <div className={styles.pkgRow}>
        <div className={styles.weight}>
          <Field id="body-weight" label="Body weight" problem={problem}>
            {(aria) => (
              <div className={editor.unitbox}>
                <input
                  {...aria}
                  className={`${editor.inp} ${styles.inp}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="e.g. 72"
                  value={text}
                  onChange={(event) => onWeight(event.target.value)}
                />
                <span>kg</span>
              </div>
            )}
          </Field>
        </div>
        <div
          className={`${styles.pkgBig} ${isKnown ? "" : styles.isIdle}`}
          aria-live="polite"
        >
          <b>
            {isKnown ? fine(perKg) : "–"}
            <small>g/kg</small>
          </b>
          <span>
            {isKnown
              ? `${number(Math.round(protein))} g of protein at ${fine(weight)} kg${hasChanged ? ` · saved ${fine(before / weight)}` : ""}`
              : Number.isFinite(protein)
                ? "Add your weight to see grams per kg"
                : "Set a protein target first"}
          </span>
        </div>
      </div>
      <div className={styles.pz} aria-hidden="true">
        <div className={styles.pzBar}>
          {ZONES.map(({ to, colour }, i) => (
            <i
              key={to}
              style={{
                flex: to - (ZONES[i - 1]?.to ?? SCALE.min),
                background: colour,
              }}
            />
          ))}
        </div>
        {isKnown && hasChanged && (
          <span
            className={`${styles.pzMk} ${styles.isSaved}`}
            style={{ left: place(before / weight) }}
          />
        )}
        {isKnown && (
          <span className={styles.pzMk} style={{ left: place(perKg) }}>
            <span>{fine(perKg)}</span>
          </span>
        )}
        <div className={styles.pzAx}>
          {ZONES.slice(0, -1).map(({ to }) => (
            <span key={to} style={{ left: place(to) }}>
              {fine(to)}
            </span>
          ))}
        </div>
      </div>
      <div className={styles.pzLeg}>
        {ZONES.slice(1).map(({ name, colour }) => (
          <span key={name}>
            <i style={{ background: colour }} />
            {name}
            {name === "Baseline" && ` ${fine(0.8)}`}
          </span>
        ))}
      </div>
      <div className={styles.pkgQuick}>
        <span>Set protein to</span>
        {[1.6, 2, 2.2].map((target) => (
          <button
            key={target}
            type="button"
            className={tools.fchip}
            disabled={!weight || !onProtein}
            onClick={() =>
              onProtein?.(Math.round(target * weight), fine(target))
            }
          >
            {fine(target)} g/kg
            {weight ? ` · ${number(Math.round(target * weight))} g` : ""}
          </button>
        ))}
      </div>
      <p className={styles.pkgNote}>
        <Icon name="lock" />
        <span>
          NutriGo has no profile and no account. Close the page and the weight
          is gone.
        </span>
      </p>
    </PageCard>
  );
}
