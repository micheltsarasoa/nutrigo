import { type KeyboardEvent, useState } from "react";
import ui from "../../shell/ui.module.css";
import type { MenuItem } from "../shared/MenuButton.tsx";
import { FoodRow } from "./FoodRow.tsx";
import {
  COLUMN_KEYS,
  type ColumnKey,
  columnOf,
  type FieldKey,
  heatOf,
  isField,
  nextSort,
  type PantryFood,
  type Sort,
  sortName,
  wordsOf,
} from "./pantry.ts";
import styles from "./Table.module.css";

type Props = {
  /** Every ingredient: the bars and the colours compare with them. */
  foods: PantryFood[];
  /** The rows, in order. */
  shown: PantryFood[];
  query: string;
  sort: Sort;
  onSort: (sort: Sort) => void;
  isCompact: boolean;
  hidden: ReadonlySet<ColumnKey>;
  selected: ReadonlySet<number>;
  onSelect: (selected: ReadonlySet<number>) => void;
  onOpen: (id: number) => void;
  onChange: (food: PantryFood, key: FieldKey, value: number | null) => void;
  /** A wrong number was left in a cell. */
  onRefused: (problem: string) => void;
  /** Its dot is pointed at. */
  litId: number | null;
  onPoint: (id: number | null) => void;
  /** The other keys of a row. */
  onKey: (event: KeyboardEvent, food: PantryFood) => void;
  /** `editKcal` opens the field of its kcal, in the row. */
  menuOf: (food: PantryFood, editKcal: () => void) => MenuItem[];
  /** ↑ on the first row. */
  onLeaveTop: () => void;
};

/** The columns with their own width or alignment. */
export const CELL: Partial<Record<ColumnKey, string>> = {
  name: styles.cName,
  category: styles.cCat,
};

export function IngredientTable({
  foods,
  shown,
  query,
  sort,
  onSort,
  isCompact,
  hidden,
  selected,
  onSelect,
  onOpen,
  onChange,
  onRefused,
  litId,
  onPoint,
  onKey,
  menuOf,
  onLeaveTop,
}: Props) {
  const columns = COLUMN_KEYS.filter((key) => !hidden.has(key));
  const ids = shown.map(({ id }) => id);
  /** The Tab key stops on this row. */
  const [lastId, setLastId] = useState<number | null>(null);
  const currentId = lastId !== null && ids.includes(lastId) ? lastId : ids[0];
  const max = (key: "carbs100g" | "protein100g" | "fat100g") =>
    Math.max(1, ...foods.map((food) => food[key]));
  const maxGrams = {
    carbs: max("carbs100g"),
    protein: max("protein100g"),
    fat: max("fat100g"),
  };
  const [editing, setEditing] = useState<{ id: number; key: FieldKey } | null>(
    null,
  );
  function moveFrom(id: number, key: FieldKey, move: 1 | 0 | -1) {
    const fields = columns.filter(isField);
    const at = ids.indexOf(id) * fields.length + fields.indexOf(key) + move;
    const next = ids[Math.floor(at / fields.length)];
    if (move && next !== undefined)
      return setEditing({ id: next, key: fields[at % fields.length]! });
    setEditing(null);
    document.getElementById(rowId(id))?.focus();
  }
  const heat = heatOf(foods);
  const count = ids.filter((id) => selected.has(id)).length;
  const hasAll = count > 0 && count === ids.length;

  function selectAll() {
    const next = new Set(selected);
    for (const id of ids)
      if (hasAll) next.delete(id);
      else next.add(id);
    onSelect(next);
  }
  function toggle(id: number, range = false) {
    const next = new Set(selected);
    const [from, to] = [ids.indexOf(currentId!), ids.indexOf(id)];
    if (range)
      for (const one of ids.slice(Math.min(from, to), Math.max(from, to) + 1))
        next.add(one);
    else if (!next.delete(id)) next.add(id);
    onSelect(next);
    setLastId(id);
  }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const row = event.target as HTMLElement;
    const at = ids.findIndex((id) => row.id === rowId(id));
    if (at < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const go = (to: number) => () => {
      const next = ids[Math.min(to, ids.length - 1)]!;
      document.getElementById(rowId(next))?.focus();
      if (event.shiftKey) onSelect(new Set([...selected, ids[at]!, next]));
    };
    const run = {
      ArrowDown: go(at + 1),
      ArrowUp: at ? go(at - 1) : onLeaveTop,
      Home: go(0),
      End: go(ids.length - 1),
      Enter: () => onOpen(ids[at]!),
      " ": () => toggle(ids[at]!),
      PageDown: go(at + 10),
      PageUp: go(Math.max(0, at - 10)),
      F2: () => setEditing({ id: ids[at]!, key: "kcal" }),
      a: selectAll,
      A: selectAll,
    }[event.key];
    if (!run) return onKey(event, shown[at]!);
    event.preventDefault();
    run();
  }
  return (
    <table
      className={`${styles.itable} ${isCompact ? styles.isCompact : ""}`}
      aria-label="Ingredients, nutrition per 100 g"
    >
      <thead>
        <tr>
          <th className={styles.cSel}>
            <input
              type="checkbox"
              className={styles.cbx}
              aria-label="Select every row shown"
              checked={hasAll}
              ref={(node) => {
                if (node) node.indeterminate = !hasAll && count > 0;
              }}
              onChange={selectAll}
            />
          </th>
          {columns.map((key) => (
            <Title key={key} column={key} sort={sort} onSort={onSort} />
          ))}
          <th className={styles.cAct}>
            <span className={ui.srOnly}>Actions</span>
          </th>
        </tr>
      </thead>
      <tbody
        onKeyDown={onKeyDown}
        onBlur={() => onPoint(null)}
        onFocus={(event) => {
          const row = event.target.closest("tr")!;
          const id = Number(row.id.replace("food-", ""));
          setLastId(id);
          onPoint(id);
        }}
      >
        {shown.map((food, index) => (
          <FoodRow
            key={food.id}
            food={food}
            columns={columns}
            index={index}
            word={wordsOf(query)[0] ?? ""}
            maxGrams={maxGrams}
            heat={food.proteinCost === null ? null : heat(food.proteinCost)}
            isCurrent={food.id === currentId}
            isSelected={selected.has(food.id)}
            onSelect={(range) => toggle(food.id, range)}
            editing={editing?.id === food.id ? editing.key : null}
            onEdit={(key) => setEditing({ id: food.id, key })}
            onMove={(move) => moveFrom(food.id, editing!.key, move)}
            onRefused={onRefused}
            isLit={food.id === litId}
            onPoint={(isOn) => onPoint(isOn ? food.id : null)}
            onChange={(key, value) => onChange(food, key, value)}
            onOpen={() => onOpen(food.id)}
            menu={menuOf(food, () => setEditing({ id: food.id, key: "kcal" }))}
          />
        ))}
      </tbody>
    </table>
  );
}

export const rowId = (id: number | undefined) => `food-${id}`;

type TitleProps = {
  column: ColumnKey;
  sort: Sort;
  onSort: (sort: Sort) => void;
};

/** The title of a column. A click sorts. */
function Title({ column, sort, onSort }: TitleProps) {
  const { name, unit, highFirst } = columnOf(column);
  const isSorted = sort.key === column;
  const next = nextSort(sort, column);
  // The names and the categories go down the alphabet, the figures go down in value.
  const isDownArrow =
    highFirst || unit.includes("€") ? sort.isDown : !sort.isDown;
  return (
    <th
      className={CELL[column]}
      aria-sort={
        isSorted ? (sort.isDown ? "descending" : "ascending") : undefined
      }
    >
      <button
        type="button"
        className={styles.th}
        title={`Sort: ${sortName(next)}`}
        onClick={() => onSort(next)}
      >
        <span className={styles.lab}>
          {name}
          {isSorted && (
            <span aria-hidden="true">{isDownArrow ? "↓" : "↑"}</span>
          )}
        </span>
        {unit && <small>{unit}</small>}
      </button>
    </th>
  );
}
