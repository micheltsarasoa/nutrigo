import type { Targets } from "@nutrigo/shared";
import {
  type KeyboardEvent,
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
} from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { percent } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import hero from "../shared/hero.module.css";
import { numberText } from "../shared/number-of.ts";
import { MACROS } from "../shared/SplitBar.tsx";
import styles from "./Designer.module.css";
import {
  balanceOf,
  type Draft,
  draftWith,
  isBlank,
  KCAL_PER_GRAM,
  type Key,
  KEYS,
  type MacroKey,
  type Mode,
  NAMES,
  type Preview,
  REFERENCE,
  shareOf,
  stepped,
  signed,
  signedPercent,
  type Values,
  valuesOf,
} from "./draft.ts";
import { HERO_COLOUR, TargetRing } from "./TargetRing.tsx";

const RANGES: Record<Key | "pct", { min: number; max: number; step: number }> =
  {
    kcal: { min: 1200, max: 4000, step: 10 },
    carbs: { min: 0, max: 600, step: 1 },
    protein: { min: 0, max: 320, step: 1 },
    fat: { min: 0, max: 200, step: 1 },
    pct: { min: 0, max: 80, step: 1 },
  };

type Props = {
  phase: "loading" | "failed" | "ready";
  draft: Draft;
  saved: Targets | null;
  mode: Mode;
  preview: Preview | null;
  isDirty: boolean;
  isSaving: boolean;
  /** Where the draft comes from: "the Lean cut preset". */
  from: string | null;
  /** In kg, for the kcal per kg. NaN when unknown. */
  weight: number;
  /** What to fix in each field, once it was left or a save was refused. */
  problems: Partial<Record<Key, string>>;
  onRetry: () => void;
  onMode: (mode: Mode) => void;
  onType: (key: Key, text: string, isLeft?: boolean) => void;
  onLeave: (key: Key) => void;
  onSave: () => void;
  onBalance: () => void;
  onUseMacros: () => void;
  onDiscard: () => void;
  onPreview: () => void;
  onRestore: (() => void) | null;
  onApply: () => void;
  onLeavePreview: () => void;
};

/** The green card: the four targets, their ring, and if they add up. */
export function Designer(props: Props) {
  const { phase, draft, mode, preview, saved, isDirty, from } = props;
  const state = preview
    ? { text: "Preview", look: styles.isPrev }
    : props.isSaving
      ? { text: "Saving…", look: styles.isDirty }
      : isDirty
        ? {
            text: Object.keys(props.problems).length
              ? "Unsaved · fix the fields"
              : "Unsaved draft",
            look: styles.isDirty,
          }
        : saved
          ? { text: "Saved", look: "" }
          : { text: "Not set", look: styles.isUnset };
  return (
    <section
      className={`${styles.thero} ${preview ? styles.isPreview : ""}`}
      data-surface="hero"
      aria-labelledby="designer-title"
      id="designer"
    >
      <div
        className={`${hero.heroAura} ${styles.heroAura}`}
        aria-hidden="true"
      />
      <header className={styles.theroHead}>
        <div>
          <p className={hero.eyebrow}>
            Daily targets{from && isDirty && !preview && ` · from ${from}`}
          </p>
          <h2 className={hero.heroTitle} id="designer-title">
            Design your day
          </h2>
        </div>
        <span
          className={`${styles.tstat} ${phase === "ready" ? state.look : ""}`}
          aria-live="polite"
        >
          <i />
          <span>
            {phase === "ready"
              ? state.text
              : phase === "failed"
                ? "Not loaded"
                : "Loading…"}
          </span>
        </span>
        {isDirty && saved && !preview && (
          <button
            type="button"
            className={styles.linkh}
            onClick={props.onDiscard}
          >
            Back to saved
          </button>
        )}
        <div
          className={`${form.seg} ${styles.segHero}`}
          role="group"
          aria-label="Enter macros as"
        >
          {(["g", "pct"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              aria-keyshortcuts={mode === key ? undefined : "M"}
              onClick={() => props.onMode(key)}
            >
              {key === "g" ? "Grams" : "% of kcal"}
            </button>
          ))}
        </div>
      </header>
      {phase === "loading" && <Loading />}
      {phase === "failed" && (
        <div className={styles.lderr} role="alert">
          <span className={styles.netbanIc}>
            <Icon name="alert" />
          </span>
          <strong>Couldn’t load your targets</strong>
          <p>Nothing is lost: they are in the database.</p>
          <button type="button" className={styles.hbtn} onClick={props.onRetry}>
            <Icon name="repeat" />
            Try again
          </button>
        </div>
      )}
      {phase === "ready" && (
        <div>
          <div className={styles.theroGrid}>
            <TargetRing
              values={preview?.values ?? draft.values}
              saved={valuesOf(saved)}
              preview={preview?.name}
            />
            <form
              className={styles.tform}
              aria-label="Daily targets"
              noValidate
              onSubmit={(event) => event.preventDefault()}
            >
              {KEYS.map((key) => (
                <Row key={key} name={key} {...props} />
              ))}
              <Balance {...props} />
            </form>
          </div>
          {preview ? (
            <PreviewBar
              preview={preview}
              before={draft.values}
              onApply={props.onApply}
              onLeave={props.onLeavePreview}
            />
          ) : (
            !saved && isBlank(draft) && <Unset {...props} />
          )}
        </div>
      )}
    </section>
  );
}

const Loading = () => (
  <div className={styles.theroGrid} aria-busy="true">
    <div className={`${styles.skel} ${styles.skelRing}`} />
    <div className={styles.skelRows}>
      {KEYS.map((key) => (
        <div key={key} className={`${styles.skel} ${styles.skelRow}`} />
      ))}
    </div>
  </div>
);

/** One target: its field, its slider, and what it gives. */
function Row({
  name: key,
  draft,
  saved: savedTargets,
  mode,
  preview,
  weight,
  problems,
  onType,
  onLeave,
  onSave,
}: Props & { name: Key }) {
  const number = useNumber();
  const id = `target-${key}`;
  const isKcal = key === "kcal";
  const values = preview?.values ?? draft.values;
  const text = preview ? draftWith(values, mode).text[key] : draft.text[key];
  const problem = preview ? undefined : problems[key];
  const inPercent = !isKcal && mode === "pct";
  const { min, max, step } = RANGES[inPercent ? "pct" : key];
  const onScale = (all: Values) =>
    inPercent ? shareOf(all, key as MacroKey) * 100 : all[key];
  const clamp = (n: number) => Math.min(Math.max(n, min), max);
  const place = (n: number) => `${((clamp(n) - min) / (max - min)) * 100}%`;
  const now = onScale(values);
  const slider = Number.isFinite(now) ? clamp(now) : min;
  const saved = onScale(valuesOf(savedTargets));
  const unit = isKcal ? "kcal" : inPercent ? "%" : "g";
  const move = (by: number) =>
    onType(
      key,
      String(
        Math.round(
          Math.min(
            Math.max((Number.isFinite(now) ? now : 2000) + by, 0),
            9990,
          ) / 10,
        ) * 10,
      ),
      true,
    );
  /** ↑ ↓ change the value, with Shift by more. Enter goes to the next field, then saves. */
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const way = { ArrowUp: 1, ArrowDown: -1 }[event.key] as 1 | -1 | undefined;
    if (preview || (!way && event.key !== "Enter")) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (way) return onType(key, stepped(key, text, way, event.shiftKey));
    const next = KEYS[KEYS.indexOf(key) + 1];
    if (!next) return onSave();
    const field = document.getElementById(`target-${next}`) as HTMLInputElement;
    field.focus();
    field.select();
  }
  const stepper = (by: number) => (
    <button
      type="button"
      className={styles.tstep}
      tabIndex={-1}
      aria-label={by < 0 ? `${-by} kcal less` : `${by} kcal more`}
      disabled={Boolean(preview)}
      onClick={() => move(by)}
    >
      <Icon name={by < 0 ? "minus" : "add"} />
    </button>
  );
  return (
    <div
      className={`${styles.trow} ${isKcal ? styles.trowK : ""}`}
      style={
        isKcal ? undefined : ({ "--c": HERO_COLOUR[key] } as CSSProperties)
      }
    >
      <label className={styles.trowLbl} htmlFor={id}>
        <span>
          {!isKcal && <i />}
          {NAMES[key]}
        </span>
        <small aria-hidden="true">
          {isKcal ? "per day" : `${KCAL_PER_GRAM[key]} kcal per gram`}
        </small>
      </label>
      <div className={`${styles.tinp} ${problem ? styles.isInvalid : ""}`}>
        {isKcal && stepper(-50)}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={isKcal ? "2200" : "0"}
          aria-label={NAMES[key]}
          aria-invalid={Boolean(problem)}
          aria-describedby={`${id}-problem ${id}-out`}
          readOnly={Boolean(preview)}
          value={text}
          onChange={(event) => onType(key, event.target.value)}
          aria-keyshortcuts={isKcal ? "T" : undefined}
          onBlur={() => onLeave(key)}
          onKeyDown={onKeyDown}
        />
        <span className={styles.tinpU}>{isKcal ? "" : unit}</span>
        {isKcal && stepper(50)}
      </div>
      <div
        className={`${styles.tslide} ${Number.isFinite(saved) ? "" : styles.noSaved}`}
        style={{ "--s": place(saved || 0) } as CSSProperties}
        title={
          Number.isFinite(saved)
            ? `Saved: ${number(Math.round(saved))} ${unit}`
            : undefined
        }
      >
        <input
          className={styles.trange}
          type="range"
          aria-label={`${NAMES[key]} slider`}
          aria-valuetext={
            Number.isFinite(now)
              ? `${number(Math.round(now))} ${unit}`
              : "empty"
          }
          min={min}
          max={max}
          step={step}
          disabled={Boolean(preview)}
          value={slider}
          style={{ "--p": place(slider) } as CSSProperties}
          onChange={(event) =>
            onType(key, numberText(Number(event.target.value)), true)
          }
        />
      </div>
      <div className={styles.trowOut} id={`${id}-out`}>
        {isKcal ? (
          <KcalResult
            kcal={values.kcal}
            saved={savedTargets?.kcal}
            weight={weight}
          />
        ) : (
          <MacroResult values={values} macro={key} mode={mode} />
        )}
      </div>
      <p className={styles.terr} id={`${id}-problem`} role="alert">
        {problem && (
          <>
            <Icon name="alert" />
            {problem}
          </>
        )}
      </p>
    </div>
  );
}

function KcalResult({
  kcal,
  saved,
  weight,
}: {
  kcal: number;
  saved: number | undefined;
  weight: number;
}) {
  const number = useNumber();
  const rounded = Math.round(kcal);
  if (!Number.isFinite(kcal)) return result("—", "kcal a day");
  return result(
    saved === undefined
      ? `${number(rounded)} kcal`
      : rounded === saved
        ? "As saved"
        : `${signed(rounded - saved, number)} kcal`,
    Number.isFinite(weight)
      ? `${number(Math.round(kcal / weight))} kcal per kg`
      : saved === undefined
        ? "not saved yet"
        : `saved ${number(saved)}`,
  );
}

function MacroResult({
  values,
  macro,
  mode,
}: {
  values: Values;
  macro: MacroKey;
  mode: Mode;
}) {
  const number = useNumber();
  const share = shareOf(values, macro);
  if (!Number.isFinite(share)) return result("—", "");
  const { min, max } = REFERENCE[macro];
  const isLow = share < min - 0.005;
  const isHigh = share > max + 0.005;
  const kcal = `${number(Math.round(values[macro] * KCAL_PER_GRAM[macro]))} kcal`;
  return result(
    mode === "g"
      ? `${kcal} · ${percent(share, 1)}`
      : `${number(Math.round(values[macro]))} g · ${kcal}`,
    `${isLow ? "▼ " : isHigh ? "▲ " : ""}ref. ${Math.round(min * 100)}–${percent(max, 1)}`,
    isLow || isHigh,
  );
}

const result = (main: ReactNode, detail: string, isOff = false) => (
  <>
    <b>{main}</b> <em className={isOff ? styles.isOff : undefined}>{detail}</em>
  </>
);

/** Do the macros add up to the kcal? */
function Balance({ draft, saved, preview, onBalance, onUseMacros }: Props) {
  const number = useNumber();
  const values = preview?.values ?? draft.values;
  const { level, macroKcal, difference, share } = balanceOf(values);
  const kcal = number(Math.round(values.kcal));
  const top = (icon: "balance" | "check" | "alert", text: ReactNode) => (
    <div className={styles.consTop}>
      <span className={styles.consIc}>
        <Icon name={icon} />
      </span>
      <p className={styles.consTxt}>{text}</p>
    </div>
  );
  if (level === "none")
    return (
      <div className={styles.cons} data-s={level}>
        {top(
          "balance",
          <>
            <b>Balance check</b>{" "}
            <span>
              {saved || !isBlank(draft)
                ? "Fix the fields above to see if the macros add up to the calories."
                : "Today shows totals without a ring until targets are saved."}
            </span>
          </>,
        )}
      </div>
    );
  const sum = number(Math.round(macroKcal));
  const change = signed(Math.round(difference), number);
  const scale = Math.max(values.kcal, macroKcal) * 1.06;
  const width = (n: number) => `${(n / scale) * 100}%`;
  return (
    <div className={styles.cons} data-s={level}>
      {level === "ok"
        ? top(
            "check",
            <>
              <b>Macros add up to {sum} kcal.</b>{" "}
              <span>
                {change} kcal ({signedPercent(share)}) against {kcal}: within
                5%, balanced.
              </span>
            </>,
          )
        : top(
            "alert",
            <>
              <b>
                Macros add up to {sum} kcal, {change} ({signedPercent(share)}).
              </b>{" "}
              <span>
                4 × carbs + 4 × protein + 9 × fat should land near {kcal} kcal.
              </span>
            </>,
          )}
      <div className={styles.cbar} aria-hidden="true">
        <span
          className={styles.cbarBand}
          style={{
            left: width(values.kcal * 0.95),
            width: width(values.kcal * 0.1),
          }}
        />
        <span className={styles.cbarFill}>
          {MACROS.map(({ key, letter }) => (
            <i
              key={key}
              className={styles[letter.toLowerCase()]}
              style={{ width: width(values[key] * KCAL_PER_GRAM[key]) }}
            />
          ))}
        </span>
        <span
          className={styles.cbarK}
          style={{ left: width(values.kcal) }}
          data-l={`target ${kcal}`}
        />
      </div>
      {level !== "ok" && !preview && (
        <div className={styles.consActs}>
          <button
            type="button"
            className={styles.hbtn}
            title="Keeps protein, scales carbs and fat ( B )"
            aria-keyshortcuts="B"
            onClick={onBalance}
          >
            <Icon name="balance" />
            Balance macros to {kcal} kcal
          </button>
          <button
            type="button"
            className={`${styles.hbtn} ${styles.hbtnGhost}`}
            onClick={onUseMacros}
          >
            Use {number(Math.round(macroKcal / 10) * 10)} kcal instead
          </button>
        </div>
      )}
    </div>
  );
}

function PreviewBar({
  preview,
  before,
  onApply,
  onLeave,
}: {
  preview: Preview;
  before: Values;
  onApply: () => void;
  onLeave: () => void;
}) {
  const number = useNumber();
  const apply = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    apply.current!.focus({ preventScroll: true });
    apply.current!.closest("section")!.scrollIntoView?.({ block: "nearest" });
  }, [preview]);
  return (
    <div className={styles.pvbar} role="region" aria-label="Preview">
      <div className={styles.pvbarT}>
        <b>Previewing {preview.name}</b>
        <span>
          {KEYS.map((key) => {
            const isKcal = key === "kcal";
            const old = Math.round(before[key]);
            const next = Math.round(preview.values[key]);
            const change = next - old;
            return (
              <span
                key={key}
                className={styles.dchip}
                style={{ "--c": `var(--${key})` } as CSSProperties}
              >
                {!isKcal && <i />}
                {isKcal ? "kcal" : NAMES[key]}{" "}
                {Number.isFinite(old) && (
                  <>
                    <s>{number(old)}</s> →{" "}
                  </>
                )}
                <b>
                  {number(next)}
                  {!isKcal && " g"}
                </b>
                {Boolean(change) && (
                  <em className={change > 0 ? styles.up : styles.down}>
                    {signed(change, number)}
                  </em>
                )}
              </span>
            );
          })}
        </span>
      </div>
      <button
        type="button"
        className={`${ui.btn} ${ui.btnGhost} ${styles.btnGhost}`}
        aria-keyshortcuts="Escape"
        onClick={onLeave}
      >
        Back to my draft{" "}
        <kbd className={ui.kbd} aria-hidden="true">
          Esc
        </kbd>
      </button>
      <button
        type="button"
        ref={apply}
        className={`${ui.btn} ${ui.btnPrimary} ${styles.btnPrimary}`}
        onClick={onApply}
      >
        <Icon name="check" />
        Apply to the draft
      </button>
    </div>
  );
}

const Unset = ({ onPreview, onRestore }: Props) => (
  <div className={styles.tunset}>
    <p>
      <b>No targets yet.</b> Today shows totals without a ring and links here.
      Start from a preset, or type your calories.
    </p>
    <button type="button" className={styles.hbtn} onClick={onPreview}>
      <Icon name="spark" />
      Preview “Maintain”
    </button>
    {onRestore && (
      <button
        type="button"
        className={`${styles.hbtn} ${styles.hbtnGhost}`}
        onClick={onRestore}
      >
        <Icon name="history" />
        Restore the last ones
      </button>
    )}
  </div>
);
