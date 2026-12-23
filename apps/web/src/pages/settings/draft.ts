import type { Targets } from "@nutrigo/shared";
import { numberOf, numberText } from "../shared/number-of.ts";
import { MACROS } from "../shared/SplitBar.tsx";

export const KCAL_PER_GRAM = { carbs: 4, protein: 4, fat: 9 };
export type MacroKey = keyof typeof KCAL_PER_GRAM;
export type Key = "kcal" | MacroKey;
export const KEYS: Key[] = ["kcal", "carbs", "protein", "fat"];
export const NAMES: Record<Key, string> = {
  kcal: "Calories",
  carbs: "Carbs",
  protein: "Protein",
  fat: "Fat",
};
const LIMITS = { carbs: 900, protein: 400, fat: 300 };
const KCAL_LIMITS = { min: 800, max: 6000 };
/** The usual share of the kcal. */
export const REFERENCE = {
  carbs: { min: 0.45, max: 0.65 },
  protein: { min: 0.1, max: 0.35 },
  fat: { min: 0.2, max: 0.35 },
};

/** Grams and kcal. NaN when a field is empty or can't be read. */
export type Values = Record<Key, number>;
/** How the macros are written: in grams, or in % of the kcal. */
export type Mode = "g" | "pct";
export type Draft = { text: Record<Key, string>; values: Values };

const record = <T>(of: (key: Key) => T) =>
  Object.fromEntries(KEYS.map((key) => [key, of(key)])) as Record<Key, T>;

export const valuesOf = (targets: Targets | null): Values =>
  record((key) => targets?.[key] ?? NaN);

/** "2 200", "2,200" and "2.200" are 2200; "43,5" is 43.5. */
const read = (text: string) =>
  numberOf(text.replace(/(\d)[\s,.](?=\d{3}$)/, "$1"));

export const shareOf = (values: Values, key: MacroKey) =>
  (values[key] * KCAL_PER_GRAM[key]) / values.kcal;

function textOf(values: Values, key: Key, mode: Mode) {
  const value =
    key === "kcal" || mode === "g"
      ? Math.round(values[key])
      : Math.round(shareOf(values, key) * 1000) / 10;
  return Number.isFinite(value) ? numberText(value) : "";
}

export const draftWith = (values: Values, mode: Mode): Draft => ({
  values,
  text: record((key) => textOf(values, key, mode)),
});
export const draftOf = (targets: Targets | null, mode: Mode) =>
  draftWith(valuesOf(targets), mode);

/** A field is typed in. In % of the kcal, the grams follow the kcal. */
export function typed(
  { text: old, values }: Draft,
  key: Key,
  value: string,
  mode: Mode,
): Draft {
  const text = { ...old, [key]: value };
  if (mode === "g") return { text, values: { ...values, [key]: read(value) } };
  const kcal = key === "kcal" ? read(value) : values.kcal;
  const grams = (macro: MacroKey) =>
    ((read(text[macro]) / 100) * kcal) / KCAL_PER_GRAM[macro];
  return {
    text,
    values: record((other) =>
      other === "kcal"
        ? kcal
        : key === "kcal" || key === other
          ? grams(other)
          : values[other],
    ),
  };
}

/** The text of a field after ↑ or ↓. `isBig`: with Shift. */
export function stepped(key: Key, text: string, way: 1 | -1, isBig: boolean) {
  const isKcal = key === "kcal";
  const step = (isKcal ? 10 : 1) * (isBig ? 10 : 1);
  const value = read(text);
  const from = Number.isFinite(value) ? value : isKcal ? 2000 : 0;
  return String(Math.max(0, Math.round((from + way * step) / step) * step));
}

/** The same grams, written another way. */
export const retyped = ({ text, values }: Draft, mode: Mode): Draft => ({
  values,
  text: { ...draftWith(values, mode).text, kcal: text.kcal },
});

/** What to fix in a field, or "". */
export function problemOf(
  key: Key,
  text: string,
  mode: Mode,
  number: (n: number) => string,
) {
  const value = read(text);
  const isEmpty = !text.trim();
  if (key === "kcal") {
    if (isEmpty) return "Enter your daily calories, like 2200.";
    if (!Number.isFinite(value)) return "Numbers only, like 2200.";
    if (value < 0) return "Calories can’t be negative.";
    if (value < KCAL_LIMITS.min)
      return `Below ${number(KCAL_LIMITS.min)} kcal isn’t a safe daily target.`;
    if (value > KCAL_LIMITS.max)
      return `Over ${number(KCAL_LIMITS.max)} kcal a day looks like a typo.`;
    return "";
  }
  if (isEmpty) return "Enter a value. 0 is fine.";
  if (!Number.isFinite(value)) return "Numbers only.";
  if (value < 0) return `${NAMES[key]} can’t be negative.`;
  if (mode === "pct") return value > 100 ? "A share can’t be over 100%." : "";
  if (value > LIMITS[key])
    return `Over ${LIMITS[key]} g of ${NAMES[key].toLowerCase()} looks like a typo.`;
  return "";
}

export const isComplete = (values: Values) =>
  KEYS.every((key) => Number.isFinite(values[key])) && values.kcal > 0;
export const isSame = (a: Values, b: Values) =>
  KEYS.every((key) => Object.is(Math.round(a[key]), Math.round(b[key])));
export const isBlank = ({ text }: Draft) =>
  KEYS.every((key) => !text[key].trim());

export const isDirty = (draft: Draft, saved: Targets | null) =>
  !isSame(draft.values, valuesOf(saved)) ||
  KEYS.some((key) => draft.text[key].trim() && Number.isNaN(draft.values[key]));

const rounded = (value: number) =>
  Number.isFinite(value) ? Math.round(value) : null;
/** Null is an empty value. */
export function changesOf({ values }: Draft, saved: Targets | null) {
  const before = valuesOf(saved);
  return KEYS.map((key) => ({
    key,
    from: rounded(before[key]),
    to: rounded(values[key]),
  })).filter(({ from, to }) => from !== to);
}

export const targetsOf = (values: Values): Targets =>
  record((key) => Math.round(values[key]));

const macroKcalOf = (values: Values) =>
  MACROS.reduce((sum, { key }) => sum + values[key] * KCAL_PER_GRAM[key], 0);

/** Do the macros add up to the kcal? */
export function balanceOf(values: Values) {
  const macroKcal = macroKcalOf(values);
  const difference = macroKcal - values.kcal;
  const share = difference / values.kcal;
  const off = Math.abs(share);
  const level = !isComplete(values)
    ? ("none" as const)
    : off <= 0.05
      ? ("ok" as const)
      : off <= 0.15
        ? ("note" as const)
        : ("warn" as const);
  return { level, macroKcal, difference, share };
}

/** Carbs and fat change so that the macros add up. The protein stays when it can. */
export function balanced(values: Values): Values {
  const { kcal, carbs, protein, fat } = values;
  const rest = kcal - 4 * protein;
  const others = 4 * carbs + 9 * fat;
  const round = (next: Partial<Values>) => {
    const all = { ...values, ...next };
    return record((key) => Math.round(all[key]));
  };
  if (rest > 0 && others > 0)
    return round({
      carbs: (carbs * rest) / others,
      fat: (fat * rest) / others,
    });
  if (rest > 0) return round({ carbs: rest / 4 });
  const scale = kcal / macroKcalOf(values);
  return round({
    carbs: carbs * scale,
    protein: protein * scale,
    fat: fat * scale,
  });
}

export const PRESETS = [
  {
    name: "Maintain",
    icon: "scale",
    values: { kcal: 2200, carbs: 250, protein: 140, fat: 73 },
    text: "Hold your weight. Carbs-forward and easy to plan.",
  },
  {
    name: "Lean cut",
    icon: "flame",
    values: { kcal: 1850, carbs: 170, protein: 170, fat: 55 },
    text: "About 15% fewer kcal, protein kept high to protect muscle.",
  },
  {
    name: "High protein",
    icon: "bolt",
    values: { kcal: 2200, carbs: 200, protein: 200, fat: 64 },
    text: "Same energy, more than a third from protein. A strength block.",
  },
  {
    name: "Endurance",
    icon: "run",
    values: { kcal: 2600, carbs: 360, protein: 140, fat: 68 },
    text: "More fuel for long rides and hikes. Carbs at 55% of kcal.",
  },
] as const;

/** Values shown in the green card before they go in the draft. */
export type Preview = { name: string; from: string; values: Values };

const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±");
/** "+100", "−50", "±0" */
export const signed = (n: number, number: (n: number) => string) =>
  sign(n) + number(Math.abs(n));
/** "+3%", and "+0.4%" under 1%. */
export function signedPercent(share: number) {
  const size = Math.abs(share) * 100;
  return `${sign(share)}${size < 1 ? Math.round(size * 10) / 10 : Math.round(size)}%`;
}
