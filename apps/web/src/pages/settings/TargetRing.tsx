import type { CSSProperties } from "react";
import { useNumber } from "../../locale.tsx";
import { Arc } from "../shared/Arc.tsx";
import { Count } from "../shared/Count.tsx";
import { percent } from "../shared/day.ts";
import { MACROS } from "../shared/SplitBar.tsx";
import styles from "./Designer.module.css";
import {
  balanceOf,
  isComplete,
  isSame,
  KCAL_PER_GRAM,
  shareOf,
  signed,
  type Values,
} from "./draft.ts";

/** Between two parts of the ring, in %. */
const GAP = 0.4;
const COLOUR = { carbs: styles.tC, protein: styles.tP, fat: styles.tF };
export const HERO_COLOUR = {
  carbs: "var(--carbs)",
  protein: "var(--protein)",
  fat: "var(--hero-fat)",
};
const TICKS = Array.from({ length: 60 }, (_, i) => i);

/** The macros one after the other, in % of a turn. */
function arcsOf(values: Values) {
  const total = Math.max(values.kcal, balanceOf(values).macroKcal);
  let start = 0;
  return MACROS.map(({ key }) => {
    const length = ((values[key] * KCAL_PER_GRAM[key]) / total) * 100;
    start += length;
    return { key, start: start - length + GAP / 2, length: length - GAP };
  });
}

type Props = {
  values: Values;
  saved: Values;
  /** The name of the values in preview. */
  preview?: string;
};

export function TargetRing({ values, saved, preview }: Props) {
  const number = useNumber();
  const isShown = isComplete(values);
  const hasSaved = isComplete(saved);
  const isSaved = isSame(values, saved);
  const { macroKcal } = balanceOf(values);
  /** The end of the kcal, in % of a turn, when the macros go over them. */
  const end = (values.kcal / Math.max(values.kcal, macroKcal)) * 100;
  const change = Math.round(values.kcal) - saved.kcal;
  const hasInner = isShown && hasSaved && !isSaved;
  return (
    <div className={styles.tring}>
      <div className={`${styles.orbit} ${isShown ? "" : styles.isEmpty}`}>
        <svg className={styles.orbitSvg} viewBox="0 0 300 300" aria-hidden>
          <defs>
            <pattern
              id="hatch-u"
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect className={styles.hatchU} width="2" height="5" />
            </pattern>
          </defs>
          <g>
            {TICKS.map((i) => (
              <line
                key={i}
                className={`${styles.oTick} ${i % 5 ? "" : styles.isMajor}`}
                x1="150"
                y1={i % 5 ? 9 : 11}
                x2="150"
                y2="5"
                transform={`rotate(${i * 6} 150 150)`}
              />
            ))}
          </g>
          <g transform="rotate(-90 150 150)">
            <circle
              className={`${styles.oTrk} ${styles.oK}`}
              cx="150"
              cy="150"
              r="124"
            />
            {isShown && (
              <>
                {macroKcal < values.kcal && (
                  <Arc
                    className={`${styles.tSeg} ${styles.oK}`}
                    radius={124}
                    start={(macroKcal / values.kcal) * 100}
                    length={(1 - macroKcal / values.kcal) * 100}
                    hatch="u"
                  />
                )}
                {arcsOf(values).map(({ key, ...arc }) => (
                  <Arc
                    key={key}
                    className={`${styles.tSeg} ${COLOUR[key]} ${styles.oK}`}
                    radius={124}
                    {...arc}
                  />
                ))}
                <Arc
                  className={`${styles.tSeg} ${styles.tOver}`}
                  radius={137}
                  start={end}
                  length={100 - end}
                />
              </>
            )}
            {hasInner &&
              arcsOf(saved).map(({ key, ...arc }) => (
                <Arc
                  key={key}
                  className={`${styles.tSeg} ${styles.tGhost} ${COLOUR[key]}`}
                  radius={106}
                  {...arc}
                />
              ))}
          </g>
          {isShown && end < 99.5 && (
            <line
              className={styles.tMark}
              x1="150"
              y1="16"
              x2="150"
              y2="40"
              style={{ transform: `rotate(${end * 3.6}deg)` }}
            />
          )}
        </svg>
        <div className={styles.orbitCenter}>
          <span className={styles.orbitLabel}>
            {preview
              ? `Preview · ${preview}`
              : !hasSaved && !isShown
                ? "Not set"
                : isSaved
                  ? "Saved"
                  : "Draft"}
          </span>
          <span className={styles.orbitValue}>
            {isShown ? <Count value={values.kcal} /> : "—"}
          </span>
          <span className={styles.orbitSub}>
            {isShown ? "kcal a day" : "Type your calories"}
          </span>
          {isShown && hasSaved && change !== 0 && (
            <span
              className={`${styles.tdelta} ${change > 0 ? styles.up : styles.down}`}
            >
              {signed(change, number)} vs saved
            </span>
          )}
        </div>
      </div>
      <div className={styles.tleg}>
        {isShown ? (
          MACROS.map(({ key, name }) => (
            <span key={key}>
              <i style={{ "--c": HERO_COLOUR[key] } as CSSProperties} />
              {name} <b>{percent(shareOf(values, key), 1)}</b>
            </span>
          ))
        ) : (
          <span>Pick a preset below, or type your targets</span>
        )}
        {hasInner && (
          <span>
            <i className={styles.g} />
            inner ring: saved
          </span>
        )}
      </div>
    </div>
  );
}
