import type { Source, Targets } from "@nutrigo/shared";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { categoryInfo } from "../shared/categories.ts";
import { percent } from "../shared/day.ts";
import editor from "../shared/Editor.module.css";
import { LivePreview } from "../shared/Editor.tsx";
import nutrition from "../shared/Nutrition.module.css";
import { Donut } from "../shared/Nutrition.tsx";
import { SplitBar } from "../shared/SplitBar.tsx";
import { useGrams } from "../shared/use-grams.ts";
import { Bar, SourceMark } from "./bits.tsx";
import { type Draft, previewOf } from "./draft.ts";
import styles from "./Editor.module.css";
import { Frame } from "./MacroTriangle.tsx";
import { macrosOf, type PantryFood, portionOf } from "./pantry.ts";
import table from "./Table.module.css";
import { pointAt, splitOf, triangle } from "./triangle.ts";

type Props = {
  draft: Draft;
  /** The ingredient before the changes. */
  food: PantryFood | null;
  source: Source | undefined;
  foods: PantryFood[];
  targets: Targets | null | undefined;
};

const SHAPE = triangle({ x: 150, y: 26 }, 220);
const UNITS = { g: "grams", ml: "millilitres", piece: "pieces" };
const MACROS = ["carbs", "protein", "fat"] as const;
const placeOf = (food: PantryFood) => pointAt(SHAPE, splitOf(food));

/** The right side of the editor: its row in the table, and where its kcal come from. */
export function EditorLive({ draft, food, source, foods, targets }: Props) {
  const number = useNumber();
  const grams = useGrams();
  const typed = previewOf(draft, source);
  const macros = macrosOf(typed);
  const split = splitOf(typed);
  const hasMacros = typed.macroKcal > 0;
  const kcal = number(Math.round(macros.kcal));
  const portion = portionOf(typed);
  const portionKcal = (macros.kcal * portion) / 100;
  const { name, colour } = categoryInfo(draft.category);
  const [now, before] = [placeOf(typed), food && placeOf(food)];
  const most = (key: (typeof MACROS)[number]) =>
    Math.max(1, ...foods.map((other) => macrosOf(other)[key]));
  return (
    <LivePreview
      label="Live preview"
      art={
        <span className={styles.art}>
          <FoodThumb category={draft.category} size="lg" />
        </span>
      }
      name={typed.name}
      unnamed="Untitled ingredient"
      sub={`${name} · counted in ${UNITS[draft.unit]}`}
    >
      <div className={styles.lvRow}>
        <table>
          <thead>
            <tr>
              <th>Row preview</th>
              <th>kcal</th>
              <th>Carbs</th>
              <th>Prot.</th>
              <th>Fat</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <div className={`${table.nm} ${styles.nm}`}>
                  <FoodThumb category={draft.category} size="sm" />
                  <span>
                    <b>
                      <span>{typed.name || "Untitled"}</span>
                      <SourceMark food={typed} />
                    </b>
                  </span>
                </div>
              </td>
              <td>
                <span className={`${table.cv} ${table.k}`}>
                  <span>{kcal}</span>
                  {hasMacros && (
                    <SplitBar nutrition={macros} className={table.split} />
                  )}
                </span>
              </td>
              {MACROS.map((key) => (
                <td key={key}>
                  <span className={table.cv}>
                    <span>
                      {grams(macros[key])}
                      <small>g</small>
                    </span>
                    <Bar
                      colour={key}
                      share={percent(
                        Math.min(macros[key], most(key)),
                        most(key),
                      )}
                    />
                  </span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className={styles.lvSec}>
        <div className={styles.lvSecH}>
          <span>Where the kcal come from</span>
          <b>{kcal} kcal</b>
        </div>
        {hasMacros ? (
          <Donut
            nutrition={macros}
            middle={percent(split.protein, 1)}
            unit="protein"
            radius={52}
            note={(share) => `${share} kcal`}
          />
        ) : (
          <div className={nutrition.donut}>
            <p className={editor.lvEmpty}>Type the macros to see the split.</p>
          </div>
        )}
      </div>
      <div className={`${styles.lvSec} ${styles.lvTern}`}>
        <div className={styles.lvSecH}>
          <span>On the macro triangle</span>
          <b>
            {hasMacros &&
              MACROS.map((key) => percent(split[key], 1)).join(" · ")}
          </b>
        </div>
        <svg viewBox="0 0 300 236" aria-hidden="true">
          <Frame shape={SHAPE} isSmall />
          {foods
            .filter(({ id }) => id !== food?.id)
            .map((other) => {
              const { x, y } = placeOf(other);
              return (
                <circle
                  key={other.id}
                  className={styles.lvOther}
                  cx={x}
                  cy={y}
                  r="2.2"
                />
              );
            })}
          {before && (
            <circle
              className={styles.lvGhost}
              cx={before.x}
              cy={before.y}
              r="7"
            />
          )}
          <g
            className={`${styles.lvDot} ${colour}`}
            style={{
              transform: `translate(${now.x}px, ${now.y}px)`,
              opacity: hasMacros ? 1 : 0,
            }}
          >
            <circle className={styles.lvPulse} r="7" />
            <circle r="7" />
          </g>
        </svg>
      </div>
      {hasMacros && (
        <p className={editor.lvEmpty}>
          {draft.unit === "piece" && typed.gramsPerUnit
            ? `1 piece (${grams(portion)} g)`
            : `A portion of ${grams(portion)} g`}
          : {number(Math.round(portionKcal))} kcal ·{" "}
          {grams((macros.protein * portion) / 100)} g protein
          {targets &&
            `, ${percent(portionKcal, targets.kcal)} of the day’s kcal`}
          .
        </p>
      )}
    </LivePreview>
  );
}
