import type { Targets } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { MACROS, SplitBar } from "../shared/SplitBar.tsx";
import card from "./Card.module.css";
import {
  isSame,
  KEYS,
  PRESETS,
  type Preview,
  signed,
  type Values,
  valuesOf,
} from "./draft.ts";
import { PageCard } from "./PageCard.tsx";
import styles from "./Presets.module.css";

/** "C 250 · P 140 · F 73 g" */
export const macrosText = (
  values: Targets | Values,
  number: (n: number) => string,
) =>
  `${MACROS.map(({ key, letter }) => `${letter} ${values[key] == null ? "–" : number(values[key])}`).join(" · ")} g`;

type Props = {
  draft: Values;
  saved: Targets | null;
  preview: Preview | null;
  isReady: boolean;
  /** Null leaves the preview. */
  onPreview: (preview: Preview | null) => void;
};

export function Presets({ draft, saved, preview, isReady, onPreview }: Props) {
  const number = useNumber();
  const before = valuesOf(saved);
  return (
    <PageCard
      icon="spark"
      title="Presets"
      sub="Preview first, then apply. Nothing is saved until you press Save."
      side={
        <span className={card.pcardS} aria-hidden="true">
          <kbd className={ui.kbd}>1</kbd>–<kbd className={ui.kbd}>4</kbd>{" "}
          preview
        </span>
      }
    >
      <div className={styles.pgrid}>
        {PRESETS.map(({ name, icon, values, text }, i) => {
          const isOn = preview?.values === values;
          const isDraft = !preview && isSame(values, draft);
          const changes = KEYS.map((key) => ({
            label: key === "kcal" ? "kcal" : key[0]!.toUpperCase(),
            by: values[key] - Math.round(before[key]),
          })).filter(({ by }) => by);
          return (
            <button
              key={name}
              type="button"
              className={styles.preset}
              aria-pressed={isOn}
              aria-keyshortcuts={String(i + 1)}
              title={`Preview ${name} ( ${i + 1} )`}
              disabled={!isReady}
              onClick={() =>
                onPreview(
                  isOn ? null : { name, from: `the ${name} preset`, values },
                )
              }
            >
              <span className={styles.presetTop}>
                <span className={styles.presetIc}>
                  <Icon name={icon} />
                </span>
                <span className={styles.presetN}>{name}</span>
              </span>
              {isOn ? (
                <span
                  className={`${ui.pill} ${styles.pill} ${card.pillPreview}`}
                >
                  Previewing
                </span>
              ) : isDraft ? (
                <span className={`${ui.pill} ${styles.pill} ${card.pillCur}`}>
                  In the draft
                </span>
              ) : (
                <kbd className={ui.kbd} aria-hidden="true">
                  {i + 1}
                </kbd>
              )}
              <span className={styles.presetK}>
                {number(values.kcal)}
                <small>kcal</small>
              </span>
              <SplitBar nutrition={values} />
              <span className={styles.presetM}>
                {macrosText(values, number)}
              </span>
              <span className={styles.presetD}>{text}</span>
              {saved && (
                <span className={card.presetVs}>
                  vs saved{" "}
                  {changes.map(({ label, by }) => (
                    <span key={label}>
                      {label}{" "}
                      <b className={by > 0 ? card.up : card.down}>
                        {signed(by, number)}
                      </b>
                    </span>
                  ))}
                  {!changes.length && <span>identical</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </PageCard>
  );
}
