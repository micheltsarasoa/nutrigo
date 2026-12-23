import {
  addStock,
  type FridgeMeal,
  type Ingredient,
  MAX_GRAMS,
  packsFor,
  type Place,
  type StockItem,
  usualPlace,
} from "@nutrigo/shared";
import { type ReactNode, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { shortDate } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import editor from "../shared/Editor.module.css";
import { numberOf } from "../shared/number-of.ts";
import {
  packGrams,
  placeName,
  PLACES,
  type Row,
  unitGrams,
  unitOf,
} from "./fridge.ts";
import styles from "./FridgePage.module.css";
import { dayMonth, useText } from "./use-text.ts";

type Props = {
  row: Row;
  /** Adds to what there is, instead of changing it. */
  isAdding: boolean;
  /** The place the table shows. */
  place: Place | undefined;
  onSave: (stock: StockItem[]) => void;
  /** While it is being saved. */
  isSaving: boolean;
  /** A failed save. */
  failure: string | null;
  onMeal: (meal: FridgeMeal) => void;
  onClose: () => void;
};

const isAmount = (grams: number) => grams >= 0 && grams <= MAX_GRAMS;

/** How much there is of one food, and until when. */
export function StockDialog(props: Props) {
  return props.isAdding ? <AddForm {...props} /> : <EditForm {...props} />;
}

function AddForm(props: Props) {
  const { row, place, onSave } = props;
  const { food, stock } = row;
  const pack = packGrams(food);
  const units = [
    ...new Set([unitOf(food), "g" as const, ...(pack ? ["pack"] : [])]),
  ];
  const [text, setText] = useState("");
  const [unit, setUnit] = useState<string>(unitOf(food));
  const [target, setTarget] = useState<Place>(
    place ?? stock[0]?.place ?? usualPlace(food.category),
  );
  const [useBy, setUseBy] = useState("");

  const size =
    unit === "pack"
      ? pack!
      : unitGrams(food, unit as Ingredient["defaultUnit"]);
  const grams = numberOf(text) * size;
  const isValid = grams > 0 && isAmount(grams);
  const next = isValid
    ? addStock(stock, {
        ingredientId: food.id,
        place: target,
        grams,
        useBy: useBy || null,
      })
    : null;
  const there = stock.find((item) => item.place === target)?.useBy;
  const kept = next?.find((item) => item.place === target)?.useBy;
  return (
    <Frame
      {...props}
      heading="Add to stock"
      action="Add to stock"
      total={next ? next.reduce((sum, item) => sum + item.grams, 0) : null}
      note={
        there && kept && kept !== useBy
          ? `. ${placeName(target)} keeps its earlier date, ${dayMonth(kept)}`
          : ""
      }
      check={() => (next ? null : "Enter a valid amount.")}
      onSave={() => onSave(next!)}
    >
      <div className={styles.inputs}>
        <label className={editor.fld}>
          <span className={`${form.lbl} ${editor.lbl}`}>Amount</span>
          <input
            className={editor.inp}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <label className={editor.fld}>
          <span className={`${form.lbl} ${editor.lbl}`}>Unit</span>
          <select
            className={editor.inp}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
          >
            {units.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className={editor.fld}>
          <span className={`${form.lbl} ${editor.lbl}`}>Place</span>
          <select
            className={editor.inp}
            value={target}
            onChange={(event) => setTarget(event.target.value as Place)}
          >
            {PLACES.map(({ key, name }) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className={editor.fld}>
          <span className={`${form.lbl} ${editor.lbl}`}>
            Use by <small>optional</small>
          </span>
          <input
            className={editor.inp}
            type="date"
            value={useBy}
            onChange={(event) => setUseBy(event.target.value)}
          />
        </label>
      </div>
    </Frame>
  );
}

function EditForm(props: Props) {
  const { row, onSave } = props;
  const { food, stock } = row;
  const isPiece = unitOf(food) === "piece";
  const [lines, setLines] = useState(() =>
    PLACES.map(({ key, name }) => {
      const item = stock.find(({ place }) => place === key);
      const grams = item?.grams ?? 0;
      const shown = grams / unitGrams(food);
      const text = String(Number(shown.toFixed(isPiece ? 1 : 0)));
      return { place: key, name, grams, shown: text, text, day: item?.useBy };
    }),
  );
  const change = (place: Place, to: { text?: string; day?: string }) =>
    setLines((all) =>
      all.map((line) => (line.place === place ? { ...line, ...to } : line)),
    );
  // An untouched field keeps the exact amount, which can be finer than the one shown.
  const next = lines.map(({ place, grams, shown, text, day }) => ({
    ingredientId: food.id,
    place,
    grams: text === shown ? grams : numberOf(text) * unitGrams(food),
    useBy: day || null,
  }));
  const isValid = next.every(({ grams }) => isAmount(grams));
  function check() {
    if (!isValid) return "Enter a valid amount.";
    const empty = next.find(({ grams, useBy }) => useBy && !grams);
    return empty
      ? `${placeName(empty.place)} has a date but no amount. Enter an amount or clear the date.`
      : null;
  }
  return (
    <Frame
      {...props}
      heading="Stock by place"
      action="Save changes"
      total={isValid ? next.reduce((sum, { grams }) => sum + grams, 0) : NaN}
      check={check}
      onSave={() => onSave(next.filter(({ grams }) => grams))}
      footStart={
        <button
          type="button"
          className={`${ui.btn} ${ui.btnDangerText}`}
          disabled={props.isSaving}
          onClick={() => onSave([])}
        >
          <Icon name="trash" />
          Remove
        </button>
      }
    >
      <div className={`${styles.stockrow} ${styles.stockhead}`} aria-hidden>
        <span>Place</span>
        <span>Amount</span>
        <span>Use by, optional</span>
      </div>
      {lines.map(({ place, name, text, day }) => (
        <div key={place} className={styles.stockrow}>
          <span className={styles.loc}>
            <Icon name={place} />
            {name}
          </span>
          <span className={styles.qtybox}>
            <input
              className={editor.inp}
              inputMode="decimal"
              autoComplete="off"
              aria-label={`Amount in ${name}`}
              onFocus={(event) => event.target.select()}
              value={text}
              onChange={(event) => change(place, { text: event.target.value })}
            />
            <em>{isPiece ? "pc" : unitOf(food)}</em>
          </span>
          <input
            className={editor.inp}
            type="date"
            aria-label={`Use-by date in ${name}`}
            value={day ?? ""}
            onChange={(event) => change(place, { day: event.target.value })}
          />
        </div>
      ))}
    </Frame>
  );
}

type FrameProps = Omit<Props, "onSave" | "isAdding" | "place"> & {
  heading: string;
  action: string;
  /** Grams at home once saved. Null: unchanged so far. NaN: a field is wrong. */
  total: number | null;
  note?: string;
  /** What is wrong, or null. */
  check: () => string | null;
  onSave: () => void;
  footStart?: ReactNode;
  children: ReactNode;
};

/** What both forms share: the head, the live line, and the planned meals. */
function Frame({
  row: { food, inStock, need, uses },
  heading,
  action,
  total,
  note = "",
  check,
  onSave,
  footStart,
  isSaving,
  failure,
  onMeal,
  onClose,
  children,
}: FrameProps) {
  const { amount, money } = useText();
  const [problem, setProblem] = useState<string | null>(null);
  const pack = packGrams(food);

  function result() {
    const have = total ?? inStock;
    if (Number.isNaN(have)) return "Enter a valid amount.";
    const needed = need?.needed ?? 0;
    const start = `${amount(food, have)} in stock · `;
    if (!needed) return `${start}Not needed for upcoming meals${note}`;
    const short = needed - have > 1e-7 ? needed - have : 0;
    const packs = packsFor(short, "g", food)?.count;
    const price = packs
      ? ` (~${money(packs * food.priceCents!)})`
      : " · no price";
    return `${start}${amount(food, needed)} needed · ${
      short ? `${amount(food, short)} to buy${price}` : "Covered"
    }${note}`;
  }
  return (
    <Dialog
      className={form.isSm}
      icon="fridge"
      title={food.name}
      sub={`${amount(food, inStock)} in stock${
        pack ? ` · ${amount(food, pack, food.pricePackUnit!)} per pack` : ""
      }`}
      action={{ label: action, disabled: isSaving }}
      problem={failure}
      footStart={footStart}
      onSubmit={() => {
        const wrong = check();
        setProblem(wrong);
        if (!wrong) onSave();
      }}
      onClose={onClose}
    >
      <div className={`${form.dlgPad} ${styles.pad}`}>
        <h3>{heading}</h3>
        {children}
        <div className={styles.callout} aria-live="polite">
          {result()}
        </div>
        <p className={form.err} role="alert">
          {problem}
        </p>
        {uses.length > 0 && (
          <div>
            <h3>Planned meals</h3>
            {uses.map(({ meal, grams }, i) => (
              <button
                key={i}
                type="button"
                className={styles.details}
                onClick={() => onMeal(meal)}
              >
                <Icon name="plan" />
                <span>
                  <b>{meal.recipe?.name ?? food.name}</b>
                  <small>
                    {shortDate(meal.date)} · {MEAL_NAMES[meal.slot]}
                  </small>
                </span>
                {amount(food, grams)}
                <Icon name="next" />
              </button>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}
