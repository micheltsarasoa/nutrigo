import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Targets } from "@nutrigo/shared";
import { ProgressBar } from "../../atoms/ProgressBar/index.ts";
import { Button } from "../../atoms/Button/index.ts";
import { Card } from "../../atoms/Card/index.ts";
import { Field } from "../../atoms/Field/index.ts";
import { FeaturePanel } from "../FeaturePanel/index.ts";
import { Ring } from "../Ring/index.ts";
import styles from "./TargetsForm.module.css";

type Props = {
  /** Strings let a demo show unparsable text. */
  initial?: { [K in keyof Targets]?: number | string | null };
  /** Only called with valid values. */
  onSave: (targets: Targets) => void;
  saving?: boolean;
  /** A failure from the caller, e.g. the request failed. */
  error?: string;
  /** Show validation errors right away instead of after the first Save. */
  checked?: boolean;
  advanced?: boolean;
};

const MACROS = [
  ["carbs", "Carbs", "250"],
  ["protein", "Protein", "120"],
  ["fat", "Fat", "70"],
] as const;
const PRESETS = [
  { label: "Maintain", kcal: 2200, carbs: 250, protein: 140, fat: 73 },
  { label: "Lean cut", kcal: 1850, carbs: 170, protein: 170, fat: 55 },
  { label: "High protein", kcal: 2200, carbs: 200, protein: 200, fat: 64 },
  { label: "Endurance", kcal: 2600, carbs: 360, protein: 140, fat: 68 },
] as const;

const num = (s: string) =>
  s.trim() === "" ? undefined : Number(s.replace(",", "."));
const nonnegative = (s: string) => {
  const value = num(s);
  return value !== undefined && Number.isFinite(value) ? Math.max(0, value) : 0;
};

function check(v: Record<string, string>) {
  const errors: Record<string, string> = {};
  const k = num(v.kcal!);
  if (k === undefined)
    errors.kcal = "Enter your daily calories, for example 2000.";
  else if (!Number.isFinite(k))
    errors.kcal = "Calories must be a number, for example 2000.";
  else if (k <= 0)
    errors.kcal = "Calories must be more than 0, for example 2000.";
  for (const [key, label, eg] of MACROS) {
    const n = num(v[key]!);
    if (n === undefined) continue;
    if (!Number.isFinite(n))
      errors[key] = `${label} must be a number, for example ${eg}.`;
    else if (n < 0)
      errors[key] =
        `${label} can’t be negative. Enter 0 or more, or leave it empty.`;
  }
  return errors;
}

export function TargetsForm({
  initial,
  onSave,
  saving,
  error,
  checked,
  advanced,
}: Props) {
  const [v, setV] = useState<Record<string, string>>({
    kcal: String(initial?.kcal ?? ""),
    carbs: String(initial?.carbs ?? ""),
    protein: String(initial?.protein ?? ""),
    fat: String(initial?.fat ?? ""),
  });
  const [tried, setTried] = useState(false);
  const [percent, setPercent] = useState(false);
  const [weight, setWeight] = useState("");
  const [preview, setPreview] = useState<(typeof PRESETS)[number]>();
  const actions = useRef<HTMLDivElement>(null);
  const errors = check(v);
  const empty = v.kcal!.trim() === "";
  const shown = tried || checked ? errors : {};
  const energy = { carbs: 4, protein: 4, fat: 9 };

  function switchMode(next: boolean) {
    if (next === percent) return;
    const kcal = nonnegative(v.kcal!);
    const converted = { ...v };
    for (const [key] of MACROS) {
      const current = num(v[key]!);
      if (current === undefined || !Number.isFinite(current) || kcal <= 0)
        continue;
      const result = next
        ? (current * energy[key] * 100) / kcal
        : (current * kcal) / (100 * energy[key]);
      converted[key] = String(Math.round(result * 100) / 100);
    }
    setV(converted);
    setPercent(next);
  }

  // Button sets aria-disabled only for `loading`, so mirror the empty-kcal state here.
  useEffect(() => {
    const b = actions.current?.querySelector("button");
    if (saving) return;
    if (empty || preview !== undefined)
      b?.setAttribute("aria-disabled", "true");
    else b?.removeAttribute("aria-disabled");
  }, [empty, preview, saving]);

  function grams(key: keyof typeof energy, kcal: number) {
    const amount = num(v[key]!);
    if (amount === undefined || !percent) return amount;
    return Math.round(((amount * kcal) / (100 * energy[key])) * 100) / 100;
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving || preview !== undefined) return;
    setTried(true);
    if (Object.keys(errors).length) return;
    const kcal = num(v.kcal!)!;
    onSave({
      kcal,
      carbs: grams("carbs", kcal),
      protein: grams("protein", kcal),
      fat: grams("fat", kcal),
    });
  }

  const field = (
    key: string,
    label: string,
    unit: string,
    placeholder: string,
  ) => (
    <Field
      label={label}
      unit={unit}
      inputMode="decimal"
      placeholder={placeholder}
      value={v[key]}
      error={shown[key]}
      onChange={(e) => setV({ ...v, [key]: e.target.value })}
    />
  );

  const target = nonnegative(v.kcal!);
  const macros = MACROS.map(([kind]) => {
    const amount = nonnegative(v[kind]!);
    return {
      kind,
      target,
      value: percent ? (target * amount) / 100 : amount * energy[kind],
    };
  });
  const total = macros.reduce((sum, item) => sum + item.value, 0);
  const saved =
    preview === undefined &&
    Boolean(initial?.kcal) &&
    target === Number(initial?.kcal) &&
    MACROS.every(([key]) => {
      const original = initial?.[key];
      const draft = grams(key, target);
      return original == null || original === ""
        ? draft === undefined
        : draft !== undefined && Math.abs(Number(original) - draft) < 0.02;
    });
  const delta = Math.round(total - target);
  const kg = num(weight);
  const protein =
    (macros.find(({ kind }) => kind === "protein")?.value ?? 0) /
    energy.protein;
  const proteinPerKg =
    kg !== undefined && kg > 0 && Number.isFinite(kg)
      ? protein / kg
      : undefined;
  const feedback = (
    <>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div ref={actions} className={styles.actions}>
        <Button
          type="submit"
          loading={saving}
          aria-keyshortcuts="Control+S Meta+S"
        >
          Save targets
        </Button>
      </div>
    </>
  );

  function range(key: string, label: string, ceiling: number, step: number) {
    const amount = nonnegative(v[key]!);
    return (
      <input
        type="range"
        aria-label={`${label} slider`}
        min={0}
        max={Math.max(amount, ceiling)}
        step={step}
        value={amount}
        onChange={(event) => setV({ ...v, [key]: event.currentTarget.value })}
      />
    );
  }

  if (advanced)
    return (
      <form className={styles.form} onSubmit={submit} noValidate>
        <FeaturePanel
          label="Daily targets"
          title="Design your day"
          compactMedia
          media={
            <Ring
              kcal={Math.round(total)}
              target={target}
              orbit={macros}
              orbitLabel="Macro energy"
            />
          }
          footer={
            <>
              <span>
                {target > 0
                  ? `${Math.round(total)} kcal from your macros · ${target} kcal goal`
                  : "Enter the calories you want to target each day."}
              </span>
              {target > 0 && (
                <span className={styles.energyDifference}>
                  {delta === 0
                    ? "Macro energy matches the target"
                    : `${Math.abs(delta)} kcal ${delta > 0 ? "above" : "below"} the target`}
                  <ProgressBar
                    label="Macro energy against the target"
                    value={Math.round(total)}
                    max={target}
                  />
                </span>
              )}
              {feedback}
            </>
          }
        >
          <span className={styles.saveState}>
            {saved ? "Saved targets" : "Unsaved draft"}
          </span>
          <div className={styles.units} role="group" aria-label="Macro units">
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={!percent}
              onClick={() => switchMode(false)}
            >
              Grams
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={percent}
              onClick={() => switchMode(true)}
            >
              % of kcal
            </Button>
          </div>
          <div className={styles.controls}>
            <div>
              {field("kcal", "Calories", "kcal", "e.g. 2000")}
              {range("kcal", "Calories", 5000, 10)}
            </div>
            {MACROS.map(([key, label], index) => (
              <div key={key} className={styles[key]}>
                {field(key, label, percent ? "%" : "g", "optional")}
                {range(
                  key,
                  label,
                  percent ? 100 : key === "fat" ? 200 : 500,
                  1,
                )}
                <span className={styles.macroEnergy}>
                  {Math.round(macros[index]!.value)} kcal ·{" "}
                  {total > 0
                    ? Math.round((macros[index]!.value / total) * 100)
                    : 0}
                  % of macro energy
                </span>
              </div>
            ))}
          </div>
        </FeaturePanel>
        <div className={styles.presetLayout}>
          <Card title="Presets">
            <div
              className={styles.presets}
              role="group"
              aria-label="Target presets"
            >
              {PRESETS.map((preset) => (
                <button
                  type="button"
                  className={styles.preset}
                  key={preset.label}
                  aria-pressed={preview === preset}
                  onClick={() => setPreview(preset)}
                >
                  <span>{preset.label}</span>
                  <b>{preset.kcal} kcal</b>
                  <small>
                    C {preset.carbs} · P {preset.protein} · F {preset.fat} g
                  </small>
                </button>
              ))}
            </div>
            {preview !== undefined && (
              <div>
                <p role="status">
                  {preview.kcal} kcal · {preview.carbs} g carbs ·{" "}
                  {preview.protein} g protein · {preview.fat} g fat
                </p>
                <Button
                  onClick={() => {
                    setV({
                      kcal: String(preview.kcal),
                      carbs: String(preview.carbs),
                      protein: String(preview.protein),
                      fat: String(preview.fat),
                    });
                    setPercent(false);
                    setPreview(undefined);
                  }}
                >
                  Apply to draft
                </Button>
                <Button variant="ghost" onClick={() => setPreview(undefined)}>
                  Cancel preview
                </Button>
              </div>
            )}
          </Card>
          <Card title="Protein per kg">
            <p className={styles.calculatorHint}>
              Compare your protein target with your body weight.
            </p>
            <Field
              label="Body weight"
              unit="kg"
              inputMode="decimal"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
            />
            {proteinPerKg !== undefined && (
              <output className={styles.calculator}>
                {proteinPerKg.toFixed(2)} g/kg
              </output>
            )}
          </Card>
        </div>
      </form>
    );

  return (
    <Card title="Daily targets">
      <form className={styles.form} onSubmit={submit} noValidate>
        <p className={styles.hint}>
          Used by the Today ring and the week chart.
        </p>
        {field("kcal", "Calories", "kcal", "e.g. 2000")}
        <div className={styles.two}>
          {field("carbs", "Carbs", "g", "optional")}
          {field("protein", "Protein", "g", "optional")}
        </div>
        {field("fat", "Fat", "g", "optional")}
        {feedback}
      </form>
    </Card>
  );
}
