import {
  type FridgeWeek,
  MAX_GRAMS,
  type Place,
  type ShoppingItem,
  type StockItem,
} from "@nutrigo/shared";
import { useState } from "react";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { PLACES, unitGrams, unitOf } from "../fridge/fridge.ts";
import form from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import editor from "../shared/Editor.module.css";
import { numberOf } from "../shared/number-of.ts";
import { plural } from "../shared/plural.ts";
import { linesFor } from "./home.ts";
import styles from "./Stock.module.css";

type Props = {
  /** What is in the basket. */
  bought: ShoppingItem[];
  /** Null while it is read, or without the network. */
  week: FridgeWeek | null;
  /** The network is there and every tick was sent. */
  isOnline: boolean;
  isSaving: boolean;
  /** A failed save. */
  failure: string | null;
  onSave: (stock: StockItem[]) => void;
  onClose: () => void;
};

/** The end of the shopping: what goes in the Fridge, how much and where. */
export function PutAwayDialog(props: Props) {
  // The form keeps what it opened with, even if the network goes.
  const [week, setWeek] = useState(props.week);
  if (!week && props.week) setWeek(props.week);
  return week ? <Form {...props} week={week} /> : <Frame {...props} />;
}

function Form(props: Props & { week: FridgeWeek }) {
  const { bought, week, onSave } = props;
  const [lines, setLines] = useState(() =>
    linesFor(bought, week).map(({ food, grams, place }) => ({
      food,
      text: String(Number((grams / unitGrams(food)).toFixed(1))),
      place,
      day: "",
    })),
  );
  const [wrongs, setWrongs] = useState<number[]>([]);
  const change = (
    at: number,
    to: { text?: string; place?: Place; day?: string },
  ) =>
    setLines((all) =>
      all.map((line, i) => (i === at ? { ...line, ...to } : line)),
    );
  const others = bought.length - lines.length;

  function submit() {
    const stock = lines.map(({ food, text, place, day }) => ({
      ingredientId: food.id,
      place,
      grams: numberOf(text) * unitGrams(food),
      useBy: day || null,
    }));
    const bad = stock.flatMap(({ grams }, i) =>
      grams >= 0 && grams <= MAX_GRAMS ? [] : i,
    );
    setWrongs(bad);
    if (bad.length) document.getElementById(`put-${bad[0]}`)?.focus();
    else onSave(stock.filter(({ grams }) => grams));
  }
  return (
    <Frame
      {...props}
      action={
        lines.length
          ? `Put away ${plural(lines.length, "food")}`
          : "Finish shop"
      }
      problem={
        wrongs.length
          ? `Enter an amount for ${lines[wrongs[0]!]!.food.name}, or 0 to leave it out.`
          : null
      }
      onSubmit={submit}
    >
      <div>
        {lines.map(({ food, text, place, day }, i) => (
          <div key={i} className={styles.putrow}>
            <span className={styles.putname}>
              <FoodThumb category={food.category} size="sm" />
              <b>{food.name}</b>
            </span>
            <label className={`${editor.unitbox} ${styles.unitbox}`}>
              <span className={ui.srOnly}>Amount of {food.name}</span>
              <input
                id={`put-${i}`}
                className={editor.inp}
                inputMode="decimal"
                autoComplete="off"
                value={text}
                aria-invalid={wrongs.includes(i) || undefined}
                onChange={(event) => change(i, { text: event.target.value })}
              />
              <em>{unitOf(food) === "piece" ? "pc" : unitOf(food)}</em>
            </label>
            <label>
              <span className={ui.srOnly}>Place for {food.name}</span>
              <select
                className={editor.inp}
                value={place}
                onChange={(event) =>
                  change(i, { place: event.target.value as Place })
                }
              >
                {PLACES.map(({ key, name }) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={ui.srOnly}>
                Use-by date of {food.name}, optional
              </span>
              <input
                className={editor.inp}
                type="date"
                value={day}
                onChange={(event) => change(i, { day: event.target.value })}
              />
            </label>
          </div>
        ))}
      </div>
      {others > 0 && (
        <p className={form.dlgSub}>
          {plural(others, "item")} not in your ingredients: left out of the
          fridge.
        </p>
      )}
    </Frame>
  );
}

type FrameProps = Omit<Props, "bought" | "week" | "onSave"> & {
  action?: string;
  problem?: string | null;
  onSubmit?: () => void;
  children?: React.ReactNode;
};

function Frame({
  isOnline,
  isSaving,
  failure,
  action = "Finish shop",
  problem,
  onSubmit = () => {},
  onClose,
  children,
}: FrameProps) {
  return (
    <Dialog
      className={styles.isPut}
      icon="fridge"
      title="Put away"
      sub="Check the amounts, choose a place, and add a date if there is one."
      action={{ label: action, disabled: isSaving || !isOnline || !children }}
      problem={
        isOnline
          ? (problem ?? failure)
          : "It needs the connection. What you ticked is safe on this device."
      }
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <div className={form.dlgPad}>
        {children ?? (isOnline && <p role="status">Loading the fridge…</p>)}
      </div>
    </Dialog>
  );
}
