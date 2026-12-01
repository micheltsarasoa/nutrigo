import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Targets } from "@nutrigo/shared";
import { Button } from "../../atoms/Button/index.ts";
import { Card } from "../../atoms/Card/index.ts";
import { Field } from "../../atoms/Field/index.ts";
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

const num = (s: string) =>
  s.trim() === "" ? undefined : Number(s.replace(",", "."));

function check(v: Record<string, string>) {
  const errors: Record<string, string> = {};
  const k = num(v.kcal!);
  if (k === undefined)
    errors.kcal = "Enter your daily calories, for example 2000.";
  else if (Number.isNaN(k))
    errors.kcal = "Calories must be a number, for example 2000.";
  else if (k <= 0)
    errors.kcal = "Calories must be more than 0, for example 2000.";
  for (const [key, label, eg] of MACROS) {
    const n = num(v[key]!);
    if (n === undefined) continue;
    if (Number.isNaN(n))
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
  const [preview, setPreview] = useState<number>();
  const actions = useRef<HTMLDivElement>(null);
  const errors = check(v);
  const empty = v.kcal!.trim() === "";
  const shown = tried || checked ? errors : {};
  const energy = { carbs: 4, protein: 4, fat: 9 };

  function switchMode(next: boolean) {
    if (next === percent) return;
    const kcal = num(v.kcal!) ?? 0;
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

  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving || preview !== undefined) return;
    setTried(true);
    if (Object.keys(errors).length) return;
    const kcal = num(v.kcal!)!;
    const grams = (key: keyof typeof energy) => {
      const amount = num(v[key]!);
      return amount === undefined || !percent
        ? amount
        : Math.round(((amount * kcal) / (100 * energy[key])) * 100) / 100;
    };
    onSave({
      kcal,
      carbs: grams("carbs"),
      protein: grams("protein"),
      fat: grams("fat"),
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

  return (
    <Card title="Daily targets">
      <form className={styles.form} onSubmit={submit} noValidate>
        <p className={styles.hint}>
          Used by the Today ring and the week chart.
        </p>
        {advanced && (
          <>
            <div role="group" aria-label="Macro units">
              <Button
                variant="ghost"
                aria-pressed={!percent}
                onClick={() => switchMode(false)}
              >
                Grams
              </Button>
              <Button
                variant="ghost"
                aria-pressed={percent}
                onClick={() => switchMode(true)}
              >
                % of kcal
              </Button>
            </div>
            <div role="group" aria-label="Target presets">
              {[1800, 2000, 2200, 2500].map((kcal) => (
                <Button
                  key={kcal}
                  variant="ghost"
                  aria-pressed={preview === kcal}
                  onClick={() => setPreview(kcal)}
                >
                  {kcal} kcal
                </Button>
              ))}
            </div>
            {preview !== undefined && (
              <div>
                <p role="status">
                  Preview {preview} kcal · 45% carbs · 25% protein · 30% fat
                </p>
                <Button
                  onClick={() => {
                    setV({
                      kcal: String(preview),
                      carbs: String(Math.round((preview * 0.45) / 4)),
                      protein: String(Math.round((preview * 0.25) / 4)),
                      fat: String(Math.round((preview * 0.3) / 9)),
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
          </>
        )}
        {field("kcal", "Calories", "kcal", "e.g. 2000")}
        <div className={styles.two}>
          {field("carbs", "Carbs", percent ? "%" : "g", "optional")}
          {field("protein", "Protein", percent ? "%" : "g", "optional")}
        </div>
        {field("fat", "Fat", percent ? "%" : "g", "optional")}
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
      </form>
    </Card>
  );
}
