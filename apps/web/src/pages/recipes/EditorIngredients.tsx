import type { Ingredient, Unit } from "@nutrigo/shared";
import { type KeyboardEvent, useRef } from "react";
import { flushSync } from "react-dom";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import ui from "../../shell/ui.module.css";
import { percent } from "../shared/day.ts";
import { plural } from "../shared/plural.ts";
import {
  type Line,
  moved,
  newLine,
  nutritionOf,
  servingsOf,
  unitsOf,
  usualQuantity,
} from "./draft.ts";
import { numberOf } from "../shared/number-of.ts";
import type { BlockProps } from "./Editor.tsx";
import { EditorSection } from "../shared/Editor.tsx";
import editor from "../shared/Editor.module.css";
import styles from "./Editor.module.css";
import { FoodField } from "./FoodField.tsx";
import { useReorder } from "./use-reorder.ts";

type Props = BlockProps & { foods: Ingredient[] };

/** The ingredients in order, each with its quantity and its kcal. */
export function IngredientLines({ draft, problems, set, foods }: Props) {
  const number = useNumber();
  const { lines } = draft;
  const list = useRef<HTMLOListElement>(null);
  const reorder = useReorder(lines.length, (from, to) =>
    set({ lines: moved(lines, from, to) }),
  );
  const { parts } = nutritionOf(draft, foods);
  const grams = parts.reduce((sum, part) => sum + part.grams, 0);
  const servings = servingsOf(draft);
  const most = Math.max(1, ...parts.map(({ kcal }) => kcal));

  const change = (key: number, line: Partial<Line>) =>
    set({ lines: lines.map((l) => (l.key === key ? { ...l, ...line } : l)) });
  const focus = (id: string) => {
    const field = list.current!.querySelector<HTMLInputElement>(`#${id}`);
    field?.focus();
    field?.select();
  };
  function add() {
    const line = newLine();
    flushSync(() => set({ lines: [...lines, line] }));
    focus(`food-${line.key}`);
  }
  function pick(line: Line, food: Ingredient) {
    const isEmpty = !(numberOf(line.quantity) > 0);
    flushSync(() =>
      change(line.key, {
        ingredientId: food.id,
        text: food.name,
        ...((isEmpty || line.ingredientId !== food.id) && {
          unit: food.defaultUnit,
          quantity: usualQuantity(food, draft.servings),
        }),
      }),
    );
    focus(`quantity-${line.key}`);
  }
  /** Enter goes to the next line, ↑ and ↓ change the quantity. */
  function onQuantityKey(event: KeyboardEvent, line: Line, at: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      const next = lines[at + 1];
      if (next) focus(`food-${next.key}`);
      else add();
    }
    const way = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    const now = numberOf(line.quantity) || 0;
    const size =
      line.unit === "piece" ? 1 : event.shiftKey ? 50 : now >= 100 ? 10 : 5;
    const next = Math.round((now + way * size) / size) * size;
    change(line.key, { quantity: String(Math.max(0, next)) });
  }

  return (
    <EditorSection
      number={2}
      title="Ingredients"
      side={
        parts.length
          ? `${plural(parts.length, "ingredient")} · ${number(Math.round(grams))} g for ${plural(servings, "serving")} · ${number(Math.round(grams / servings))} g a serving`
          : "Quantities for the whole recipe"
      }
    >
      <ol
        ref={list}
        className={styles.irows}
        aria-label="Ingredients, in order"
      >
        {lines.map((line, i) => {
          const { key, quantity, unit } = line;
          const food = foods.find(({ id }) => id === line.ingredientId);
          const name = food?.name ?? `ingredient ${i + 1}`;
          const kcal = parts.find((part) => part.key === key)?.kcal ?? 0;
          const wrong = [problems[`food-${key}`], problems[`quantity-${key}`]];
          return (
            <li
              key={key}
              className={`${styles.ir} ${wrong.some(Boolean) ? styles.isInvalid : ""} ${reorder.classOf(i)}`}
              {...reorder.row(i)}
            >
              <Grip label={`Move ${name}`} {...reorder.grip(i)} />
              {food ? (
                <FoodThumb category={food.category} size="sm" />
              ) : (
                <span
                  className={`${ui.thumb} ${ui.thumbSm}`}
                  aria-hidden="true"
                >
                  <Icon name="search" />
                </span>
              )}
              <div className={styles.irN}>
                <FoodField
                  id={`food-${key}`}
                  label={`Ingredient ${i + 1}`}
                  text={line.text}
                  isPicked={food !== undefined}
                  isInvalid={Boolean(wrong[0])}
                  problemId={`problem-${key}`}
                  foods={foods}
                  used={
                    new Set(
                      lines.flatMap((l) =>
                        l.key === key ? [] : (l.ingredientId ?? []),
                      ),
                    )
                  }
                  onText={(text) => {
                    const known = foods.find(
                      (f) => fold(f.name) === fold(text.trim()),
                    );
                    change(key, {
                      text,
                      ingredientId: known?.id ?? null,
                      ...(known && { unit: known.defaultUnit }),
                    });
                  }}
                  onPick={(food) => pick(line, food)}
                />
              </div>
              <div className={`${styles.irW} ${editor.unitbox}`}>
                <input
                  className={editor.inp}
                  id={`quantity-${key}`}
                  aria-label={`Quantity of ${name}`}
                  aria-invalid={Boolean(wrong[1])}
                  aria-describedby={`problem-${key}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  value={quantity}
                  onChange={(event) =>
                    change(key, { quantity: event.target.value })
                  }
                  onKeyDown={(event) => onQuantityKey(event, line, i)}
                />
                <UnitPick
                  units={unitsOf(food, unit)}
                  unit={unit}
                  label={`Unit of ${name}`}
                  onUnit={(unit) => change(key, { unit })}
                />
              </div>
              <span className={styles.irK}>
                <span>
                  <b>{number(Math.round(kcal))}</b> kcal
                </span>
                <i>
                  <s style={{ width: percent(kcal, most) }} />
                </i>
              </span>
              <RemoveButton
                label={`Remove ${name}`}
                onClick={() =>
                  set({ lines: lines.filter((l) => l.key !== key) })
                }
              />
              <p className={styles.irE} id={`problem-${key}`}>
                {wrong.filter(Boolean).join(" ")}
              </p>
            </li>
          );
        })}
      </ol>
      <p className={editor.secErr} aria-live="polite">
        {problems.lines}
      </p>
      <button
        type="button"
        className={styles.addrow}
        data-invalid={Boolean(problems.lines)}
        onClick={add}
      >
        <Icon name="add" />
        Add ingredient
      </button>
    </EditorSection>
  );
}

type UnitProps = {
  units: Unit[];
  unit: Unit;
  label: string;
  onUnit: (unit: Unit) => void;
};

const UNITS: Record<Unit, string> = { g: "g", ml: "ml", piece: "pc" };

/** Plain text when there is only one. */
const UnitPick = ({ units, unit, label, onUnit }: UnitProps) =>
  units.length === 1 ? (
    <span>{UNITS[unit]}</span>
  ) : (
    <select
      aria-label={label}
      value={unit}
      onChange={(event) => onUnit(event.target.value as Unit)}
    >
      {units.map((one) => (
        <option key={one} value={one}>
          {UNITS[one]}
        </option>
      ))}
    </select>
  );

type GripProps = { label: string } & ReturnType<
  ReturnType<typeof useReorder>["grip"]
>;

export const Grip = ({ label, ...grip }: GripProps) => (
  <button
    type="button"
    className={styles.grip}
    aria-label={`${label}: ↑ or ↓`}
    title="Drag, or Alt + ↑ ↓"
    {...grip}
  >
    <Icon name="grip" />
  </button>
);

type RemoveProps = { label: string; onClick: () => void };

export const RemoveButton = ({ label, onClick }: RemoveProps) => (
  <button
    type="button"
    className={`${ui.iconBtn} ${styles.iconBtn}`}
    aria-label={label}
    onClick={onClick}
  >
    <Icon name="trash" />
  </button>
);
