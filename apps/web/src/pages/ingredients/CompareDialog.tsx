import { type CSSProperties, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { categoryInfo } from "../shared/categories.ts";
import { percent } from "../shared/day.ts";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import editor from "../shared/Editor.module.css";
import { MenuButton } from "../shared/MenuButton.tsx";
import { Rich } from "../shared/Rich.tsx";
import { SplitBar } from "../shared/SplitBar.tsx";
import { useGrams } from "../shared/use-grams.ts";
import { Bar, CategoryChip } from "./bits.tsx";
import styles from "./Compare.module.css";
import {
  BASES,
  type Basis,
  type ComparedRow,
  compareFoods,
} from "./compare.ts";
import { closest, macrosOf, type PantryFood } from "./pantry.ts";

type Props = {
  /** 2 to 4. */
  foods: PantryFood[];
  /** To add another one. */
  pantry: PantryFood[];
  onChange: (ids: number[]) => void;
  onSelect: () => void;
  onClose: () => void;
};

/** `#cmp-dialog` of the prototype: 2 to 4 ingredients side by side. */
export function CompareDialog({
  foods,
  pantry,
  onChange,
  onSelect,
  onClose,
}: Props) {
  const number = useNumber();
  const [basis, setBasis] = useState<Basis>("100g");
  const ids = foods.map(({ id }) => id);
  const rows = compareFoods(foods, basis);
  const quality = rows.findIndex(({ isQuality }) => isQuality);
  const summary = useSummary(foods, rows, basis);
  const canAdd = foods.length < 4;
  const columns = {
    "--n": foods.length + (canAdd ? 1 : 0),
  } as CSSProperties;
  const row = (row: ComparedRow) => (
    <Row key={row.key} row={row} foods={foods} basis={basis} style={columns} />
  );
  return (
    <Dialog
      className={styles.isCmp}
      icon="compare"
      title={`Compare ${foods.length} ingredients`}
      sub={BASES[basis].sub}
      headEnd={
        <div
          className={`${form.seg} ${styles.seg}`}
          role="group"
          aria-label="Basis"
        >
          {(Object.keys(BASES) as Basis[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={basis === key}
              onClick={() => setBasis(key)}
            >
              {BASES[key].name}
            </button>
          ))}
        </div>
      }
      footStart={
        <span className={editor.edfootHint}>
          Green marks the best value in each row
        </span>
      }
      cancel="Select these in the table"
      onCancel={onSelect}
      action={{ label: "Done", disabled: false }}
      onSubmit={onClose}
      onClose={onClose}
    >
      <div
        className={form.dlgPad}
        tabIndex={0}
        role="group"
        aria-label="Values"
      >
        {summary && (
          <div className={styles.cmpVerdict} data-surface="hero">
            <span className={form.insightIc} aria-hidden="true">
              <Icon name="spark" />
            </span>
            <p>
              <Rich text={summary} />
            </p>
          </div>
        )}
        <div className={styles.cmp} role="table" aria-label="Comparison">
          <div
            className={`${styles.cmpRow} ${styles.cmpHead}`}
            style={columns}
            role="row"
          >
            <span role="columnheader">
              <span className={ui.srOnly}>Value</span>
            </span>
            {foods.map((food) => (
              <div
                key={food.id}
                className={`${styles.cmph} ${categoryInfo(food.category).colour}`}
                role="columnheader"
              >
                <FoodThumb category={food.category} size="sm" />
                <b>{food.name}</b>
                <CategoryChip category={food.category} isSmall />
                <SplitBar nutrition={macrosOf(food)} className={styles.split} />
                {foods.length > 2 && (
                  <button
                    type="button"
                    className={ui.iconBtn}
                    aria-label={`Remove ${food.name}`}
                    onClick={() => onChange(ids.filter((id) => id !== food.id))}
                  >
                    <Icon name="close" />
                  </button>
                )}
              </div>
            ))}
            {canAdd && (
              <div role="columnheader" className={styles.addCell}>
                <MenuButton
                  className={`${styles.cmph} ${styles.cmphAdd}`}
                  label="Add one"
                  title={`Close to ${foods[0]!.name}`}
                  items={closest(foods[0]!, pantry, 7, ids).map((food) => ({
                    label: food.name,
                    icon: `food-${food.category}` as const,
                    hint: `${number(Math.round(food.kcal100g))} kcal`,
                    run: () => onChange([...ids, food.id]),
                  }))}
                >
                  <Icon name="add" />
                  Add one
                </MenuButton>
              </div>
            )}
          </div>
          <Section>Energy and macros</Section>
          {rows.slice(0, quality).map(row)}
          <Section>Quality and cost</Section>
          {rows.slice(quality).map(row)}
        </div>
      </div>
    </Dialog>
  );
}

const Section = ({ children }: { children: string }) => (
  <div role="row">
    <div className={styles.cmpSec} role="cell">
      {children}
    </div>
  </div>
);

type RowProps = {
  row: ComparedRow;
  foods: PantryFood[];
  basis: Basis;
  style: CSSProperties;
};

function Row({ row, foods, basis, style }: RowProps) {
  const text = useValueText();
  const { label, sub, unit, colour, values, best, win } = row;
  const known = values.filter((value) => value !== null);
  const [min, max] = [Math.min(...known), Math.max(...known)];
  return (
    <div className={styles.cmpRow} style={style} role="row">
      <span
        className={styles.cmpLbl}
        style={{ "--c": `var(--${colour})` } as CSSProperties}
        role="rowheader"
      >
        <span>
          <i />
          {label}
        </span>
        <small>{sub ?? BASES[basis].short}</small>
      </span>
      {values.map((value, i) => {
        // For a price, the longest bar is the cheapest.
        const share =
          !value || !max
            ? "0%"
            : unit === "€"
              ? percent(min, value)
              : percent(value, max);
        return (
          <div
            key={foods[i]!.id}
            className={`${styles.cmpc} ${i === best ? styles.isWin : ""}`}
            role="cell"
          >
            <b>
              {text(value, unit)}
              {value !== null && unit && unit !== "€" && unit !== "%" && (
                <small>{unit}</small>
              )}
            </b>
            {i === best ? (
              <span className={styles.win}>
                <Icon name="check" />
                {win}
              </span>
            ) : (
              <span />
            )}
            <Bar colour={colour} share={share} />
          </div>
        );
      })}
    </div>
  );
}

function useValueText() {
  const number = useNumber();
  const grams = useGrams();
  const money = useEUR();
  return (value: number | null, unit: ComparedRow["unit"]) => {
    if (value === null) return "—";
    if (unit === "€") return money(Math.round(value));
    if (unit === "%") return `${Math.round(value)} %`;
    return unit === "g" ? grams(value) : number(Math.round(value));
  };
}

/** One sentence on the winners: three at most. */
function useSummary(foods: PantryFood[], rows: ComparedRow[], basis: Basis) {
  const text = useValueText();
  const bestOf = (key: string) => {
    const { best, values, unit } = rows.find((row) => row.key === key)!;
    return best === null
      ? null
      : { name: `**${foods[best]!.name}**`, value: text(values[best]!, unit) };
  };
  const protein = bestOf("protein");
  const cost = bestOf("proteinCost");
  const kcal = basis === "100kcal" ? null : bestOf("kcal");
  const fibre = bestOf("fibre");
  const basisText =
    basis === "100kcal" ? "for the same kcal" : BASES[basis].short;
  const parts = [
    protein &&
      `${protein.name} brings the most protein ${basisText} (${protein.value} g)`,
    cost && `${cost.name} is the cheapest protein at ${cost.value} per 10 g`,
    kcal && `${kcal.name} is the lightest at ${kcal.value} kcal`,
    fibre && `${fibre.name} has the most fibre`,
  ].filter(Boolean);
  return parts.length ? `${parts.slice(0, 3).join(". ")}.` : null;
}
