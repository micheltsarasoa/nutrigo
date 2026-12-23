import type { CSSProperties, ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { percent } from "../shared/day.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { Marked } from "../shared/Marked.tsx";
import { MenuButton, type MenuItem } from "../shared/MenuButton.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { plural } from "../shared/plural.ts";
import { SplitBar } from "../shared/SplitBar.tsx";
import { useGrams } from "../shared/use-grams.ts";
import { fold } from "../../shell/fold.ts";
import { Bar, CategoryChip, SourceMark } from "./bits.tsx";
import { CELL, rowId } from "./IngredientTable.tsx";
import { numberProblem } from "./draft.ts";
import { NumberInput } from "./NumberInput.tsx";
import {
  type ColumnKey,
  columnOf,
  type FieldKey,
  FIELDS,
  isField,
  macrosOf,
  type PantryFood,
} from "./pantry.ts";
import styles from "./Table.module.css";

type Props = {
  food: PantryFood;
  columns: ColumnKey[];
  /** Its place in the table: the rows appear one after the other. */
  index: number;
  /** The searched word, in green in the name. */
  word: string;
  /** The highest of the pantry: a full bar. */
  maxGrams: { carbs: number; protein: number; fat: number };
  heat: "cheap" | "fair" | "pricey" | null;
  isCurrent: boolean;
  isSelected: boolean;
  onSelect: (range: boolean) => void;
  /** The number being changed in this row. */
  editing: FieldKey | null;
  onEdit: (key: FieldKey) => void;
  /** Its place on the triangle is pointed at. */
  isLit: boolean;
  onPoint: (isOn: boolean) => void;
  onChange: (key: FieldKey, value: number | null) => void;
  onRefused: (problem: string) => void;
  /** Goes on with the next number, or the one before. */
  onMove: (move: 1 | 0 | -1) => void;
  onOpen: () => void;
  menu: MenuItem[];
};

const HEAT = {
  cheap: styles.heat1,
  fair: styles.heat2,
  pricey: styles.heat4,
};

export function FoodRow({
  food,
  columns,
  index,
  word,
  maxGrams,
  heat,
  isCurrent,
  isSelected,
  onSelect,
  editing,
  onEdit,
  isLit,
  onPoint,
  onChange,
  onRefused,
  onMove,
  onOpen,
  menu,
}: Props) {
  const number = useNumber();
  const grams = useGrams();
  const money = useEUR();
  const macros = macrosOf(food);
  const price = (cents: number | null, why?: string) =>
    cents === null ? (
      <span className={styles.mutedCell} title={why}>
        —
      </span>
    ) : (
      money(Math.round(cents))
    );
  const macro = (key: "carbs" | "protein" | "fat") => (
    <Figure value={grams(macros[key])} unit="g">
      <Bar colour={key} share={percent(macros[key], maxGrams[key])} />
    </Figure>
  );
  const other = (value: number | null | undefined, unit = "g") =>
    value == null ? (
      <span className={styles.mutedCell}>—</span>
    ) : (
      <Figure
        value={unit === "mg" ? number(value) : grams(value)}
        unit={unit}
      />
    );
  const cells: Record<ColumnKey, ReactNode> = {
    name: <Name food={food} word={word} />,
    category: <CategoryChip category={food.category} />,
    kcal: (
      <span className={`${styles.cv} ${styles.k}`}>
        <span>
          {food.isOff && (
            <span
              className={styles.kflag}
              title={`${food.gap > 0 ? "Above" : "Below"} the macros by ${percent(Math.abs(food.gap), 1)}: they give ${number(Math.round(food.macroKcal))} kcal`}
            >
              <Icon name="alert" />
            </span>
          )}
          {number(Math.round(macros.kcal))}
        </span>
        <SplitBar nutrition={macros} className={styles.split} />
      </span>
    ),
    carbs: macro("carbs"),
    protein: macro("protein"),
    fat: macro("fat"),
    fibre: other(food.fibre100g),
    sugars: other(food.sugars100g),
    sodium: other(food.sodiumMg100g, "mg"),
    price: price(food.costPer100g),
    proteinCost: price(
      food.proteinCost,
      food.protein100g < 5 ? "Under 5 g protein per 100 g" : "No price",
    ),
    used: <UsedIn food={food} onOpen={onOpen} />,
  };
  return (
    <tr
      id={rowId(food.id)}
      className={`${styles.row} ${isSelected ? styles.isSel : ""} ${isLit ? styles.isHl : ""}`}
      onPointerEnter={() => onPoint(true)}
      onPointerLeave={() => onPoint(false)}
      tabIndex={isCurrent ? 0 : -1}
      style={{ "--i": index } as CSSProperties}
    >
      <td className={styles.cSel}>
        <input
          type="checkbox"
          className={styles.cbx}
          aria-label={`Select ${food.name}`}
          tabIndex={-1}
          checked={isSelected}
          onChange={(event) =>
            onSelect((event.nativeEvent as MouseEvent).shiftKey)
          }
        />
      </td>
      {columns.map((key) => (
        <td
          key={key}
          className={key === "proteinCost" && heat ? HEAT[heat] : CELL[key]}
          onClick={key === "name" || key === "category" ? onOpen : undefined}
          {...(isField(key) && {
            "data-edit": key,
            title: "Double-click to edit",
            onDoubleClick: () => onEdit(key),
          })}
        >
          {isField(key) && key === editing ? (
            <NumberInput
              label={`${columnOf(key).name} of ${food.name}`}
              value={food[FIELDS[key]] ?? null}
              onSave={(value) => onChange(key, value)}
              check={(text) => numberProblem(key, text)}
              onRefused={onRefused}
              onClose={onMove}
            />
          ) : (
            cells[key]
          )}
        </td>
      ))}
      <td className={styles.cAct}>
        <MenuButton
          className={`${ui.iconBtn} ${styles.rowmore}`}
          label={`Actions for ${food.name}`}
          title={food.name}
          items={menu}
        >
          <Icon name="more" />
        </MenuButton>
      </td>
    </tr>
  );
}

type FigureProps = { value: string; unit: string; children?: ReactNode };

const Figure = ({ value, unit, children }: FigureProps) => (
  <span className={styles.cv}>
    <span>
      {value}
      <small>{unit}</small>
    </span>
    {children}
  </span>
);

function Name({ food, word }: { food: PantryFood; word: string }) {
  const grams = useGrams();
  const { name, secondName, category, defaultUnit, gramsPerUnit } = food;
  const isSecond =
    word && !fold(name).includes(word) && fold(secondName ?? "").includes(word);
  return (
    <div className={styles.nm}>
      <FoodThumb category={category} size="sm" />
      <span>
        <b>
          <span>
            <Marked text={name} word={word} />
          </span>
          <SourceMark food={food} />
        </b>
        <small>
          {isSecond ? (
            <>
              matches “<Marked text={secondName!} word={word} />”
            </>
          ) : (
            secondName
          )}
          {defaultUnit === "piece" &&
            gramsPerUnit &&
            `${secondName ? " · " : ""}1 pc = ${grams(gramsPerUnit)} g`}
        </small>
      </span>
    </div>
  );
}

type UsedInProps = { food: PantryFood; onOpen: () => void };

function UsedIn({ food: { recipes }, onOpen }: UsedInProps) {
  if (!recipes.length)
    return <span className={`${styles.used} ${styles.usedNone}`}>Unused</span>;
  return (
    <button
      type="button"
      className={styles.used}
      tabIndex={-1}
      aria-label={`Used in ${plural(recipes.length, "recipe")}: show them`}
      onClick={onOpen}
    >
      <span className={styles.stk} aria-hidden="true">
        {recipes.slice(0, 2).map(({ id, drawing, mealTypes: [meal] }) => (
          <span key={id} className={MEAL_COLOUR[meal!]}>
            <DishDrawing drawing={drawing} meal={meal!} />
          </span>
        ))}
      </span>
      {recipes.length}
    </button>
  );
}
