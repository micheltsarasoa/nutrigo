import {
  Category,
  IngredientCandidate,
  type IngredientInput,
  type NutritionSource,
  type Targets,
  type Unit,
} from "@nutrigo/shared";
import { type CSSProperties, Fragment, type ReactNode, useState } from "react";
import { z } from "zod";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useEUR, useNumber } from "../../locale.tsx";
import { fold } from "../../shell/fold.ts";
import ui from "../../shell/ui.module.css";
import { categoryInfo } from "../shared/categories.ts";
import { percent } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { Editor, EditorSection, Field } from "../shared/Editor.tsx";
import editor from "../shared/Editor.module.css";
import { numberOf, numberText } from "../shared/number-of.ts";
import { plural } from "../shared/plural.ts";
import { useApi } from "../shared/use-api.ts";
import { useGrams } from "../shared/use-grams.ts";
import {
  type Draft,
  draftOfCandidate,
  inputOf,
  type NumberKey,
  numberProblem,
  previewOf,
  problemsOf,
} from "./draft.ts";
import styles from "./Editor.module.css";
import { EditorLive } from "./EditorLive.tsx";
import { ciqualUrl, SearchAnswer } from "./api.ts";
import { type PantryFood, SOURCES } from "./pantry.ts";

/** Where imported values come from. */
export type Origin = { source: NutritionSource; externalId: string };

type Props = {
  /** Null for a new one. */
  food: PantryFood | null;
  /** What it starts with. */
  start: Draft;
  /** Of the values in `start`. */
  origin: Origin | null;
  foods: PantryFood[];
  targets: Targets | null | undefined;
  saving: boolean;
  problem: string | null;
  /** Null when nothing changed. */
  onSave: (input: IngredientInput | null, origin: Origin | null) => void;
  onDiscard: () => void;
  onClose: () => void;
};

const UNITS: Record<Unit, string> = {
  g: "Grams",
  ml: "Millilitres",
  piece: "Pieces",
};

/** `#editor` of the prototype: an ingredient on the left, its row and its place on the triangle on the right. */
export function IngredientEditor({
  food,
  start,
  origin: startOrigin,
  foods,
  targets,
  saving,
  problem,
  onSave,
  onDiscard,
  onClose,
}: Props) {
  const [draft, setDraft] = useState(start);
  const [origin, setOrigin] = useState(startOrigin);
  /** A problem shows once its field was left, or after the first try. */
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [hasTried, setTried] = useState(false);
  const all = problemsOf(draft, foods, food?.id);
  const problems = Object.fromEntries(
    Object.entries(all).filter(([key]) => hasTried || left.has(key)),
  );
  const set = (change: Partial<Draft>) =>
    setDraft((old) => ({ ...old, ...change }));
  const isSame = JSON.stringify(draft) === JSON.stringify(start);

  function save() {
    if (Object.keys(all).length) {
      setTried(true);
      return false;
    }
    onSave(isSame && food ? null : inputOf(draft), origin);
    return true;
  }
  function changeUnit(unit: Unit) {
    set({
      unit,
      ...(unit === "ml" && !draft.gramsPerUnit.trim() && { gramsPerUnit: "1" }),
      // The pack follows, unless another unit was chosen for it.
      ...((!draft.packQty.trim() || draft.packUnit === draft.unit) && {
        packUnit: unit,
      }),
    });
  }
  const numberField = (
    key: NumberKey,
    label: ReactNode,
    unit: string,
    isOptional = false,
  ) => (
    <Field
      key={key}
      id={`ed-${key}`}
      label={<span className={styles.label}>{label}</span>}
      isOptional={isOptional}
      problem={problems[key]}
    >
      {(aria) => (
        <div className={editor.unitbox}>
          <input
            {...aria}
            className={`${editor.inp} ${unit.length > 1 ? styles.isSm : ""}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft[key]}
            onChange={(event) => set({ [key]: event.target.value })}
            onBlur={() =>
              draft[key].trim() && setLeft((old) => new Set(old).add(key))
            }
          />
          <span>{unit}</span>
        </div>
      )}
    </Field>
  );
  const macro = (key: "kcal" | "carbs" | "protein" | "fat", name: string) =>
    numberField(
      key,
      <>
        <i style={{ "--c": `var(--${key})` } as CSSProperties} />
        {name}
      </>,
      key === "kcal" ? "kcal" : "g",
    );
  const uses = food?.recipes.length ?? 0;

  return (
    <Editor
      className={styles.isEditor}
      title={
        food
          ? "Edit ingredient"
          : startOrigin
            ? "Review the import"
            : "New ingredient"
      }
      sub={
        food
          ? `${food.name} · ${uses ? `${plural(uses, "recipe")} ${uses === 1 ? "updates" : "update"} when you save` : "not in any recipe yet"}`
          : startOrigin
            ? "Check the values, adjust the name, then save"
            : "Values per 100 g, as on the pack"
      }
      action={food ? "Save changes" : "Add ingredient"}
      thing="field"
      problemCount={hasTried ? Object.keys(all).length : 0}
      isChanged={!isSame || Boolean(startOrigin)}
      saving={saving}
      problem={problem}
      onSave={save}
      onDiscard={onDiscard}
      onClose={onClose}
    >
      <>
        {(origin ?? (food && food.source !== "manual")) && (
          <SourceBand {...(origin ?? food!)} />
        )}
        <EditorSection number={1} title="Basics">
          <Field id="ed-name" label="Name" problem={problems.name}>
            {(aria) => (
              <>
                <input
                  {...aria}
                  className={`${editor.inp} ${editor.inpTitle}`}
                  type="text"
                  autoComplete="off"
                  maxLength={100}
                  placeholder="e.g. Flocons d’avoine"
                  value={draft.name}
                  onChange={(event) => set({ name: event.target.value })}
                  onBlur={() =>
                    draft.name.trim() &&
                    setLeft((old) => new Set(old).add("name"))
                  }
                />
                <NameHint
                  draft={draft}
                  foods={foods}
                  id={food?.id}
                  onFill={(found) => {
                    const { category, kcal, carbs, protein, fat, ...others } =
                      draftOfCandidate(found);
                    const { fibre, sugars, sodium } = others;
                    set({ category, kcal, carbs, protein, fat });
                    set({ fibre, sugars, sodium });
                    setOrigin(found);
                  }}
                />
              </>
            )}
          </Field>
          <fieldset className={form.fs}>
            <legend className={form.lbl}>Category</legend>
            <div className={styles.catpick}>
              {Category.options.map((category) => {
                const { name, colour } = categoryInfo(category);
                return (
                  <Fragment key={category}>
                    <input
                      type="radio"
                      name="category"
                      id={`ed-cat-${category}`}
                      checked={draft.category === category}
                      onChange={() => set({ category })}
                    />
                    <label htmlFor={`ed-cat-${category}`} className={colour}>
                      <span>
                        <Icon name={`food-${category}`} />
                      </span>
                      {name}
                    </label>
                  </Fragment>
                );
              })}
            </div>
          </fieldset>
          <div className={styles.frow2}>
            <fieldset className={`${form.fs} ${editor.fld}`}>
              <legend className={`${form.lbl} ${editor.lbl}`}>
                Counted in
              </legend>
              <div className={styles.unitseg}>
                {(Object.keys(UNITS) as Unit[]).map((unit) => (
                  <Fragment key={unit}>
                    <input
                      type="radio"
                      name="unit"
                      id={`ed-unit-${unit}`}
                      checked={draft.unit === unit}
                      onChange={() => changeUnit(unit)}
                    />
                    <label htmlFor={`ed-unit-${unit}`}>{UNITS[unit]}</label>
                  </Fragment>
                ))}
              </div>
            </fieldset>
            {draft.unit !== "g" &&
              numberField(
                "gramsPerUnit",
                `Grams per ${draft.unit === "piece" ? "piece" : "ml"}`,
                "g",
              )}
          </div>
          <div className={styles.frow2}>
            <Field id="ed-second" label="Other names" isOptional>
              {(aria) => (
                <input
                  {...aria}
                  className={editor.inp}
                  type="text"
                  autoComplete="off"
                  maxLength={200}
                  placeholder="To find it: oats porridge"
                  value={draft.secondName}
                  onChange={(event) => set({ secondName: event.target.value })}
                />
              )}
            </Field>
            {draft.unit !== "piece" &&
              numberField("portion", "Usual portion", "g", true)}
          </div>
        </EditorSection>
        <EditorSection
          number={2}
          title="Nutrition per 100 g"
          side="Carbs, protein and fat in grams"
        >
          <div className={editor.frow}>
            {macro("kcal", "Energy")}
            {macro("carbs", "Carbs")}
            {macro("protein", "Protein")}
            {macro("fat", "Fat")}
          </div>
          <KcalCheck draft={draft} onUse={(kcal) => set({ kcal })} />
          <div className={styles.frow3}>
            {numberField("fibre", "Fibre", "g", true)}
            {numberField("sugars", "of which sugars", "g", true)}
            {numberField("sodium", "Sodium", "mg", true)}
          </div>
        </EditorSection>
        <EditorSection
          number={3}
          title="Price"
          side="Optional · for the grocery list and the cost columns"
        >
          <div className={styles.frow3}>
            {numberField("price", "Price of a pack", "€")}
            {numberField("packQty", "Pack size", "")}
            <Field id="ed-pack-unit" label="Pack unit">
              {(aria) => (
                <select
                  {...aria}
                  className={editor.inp}
                  value={draft.packUnit}
                  onChange={(event) =>
                    set({ packUnit: event.target.value as Unit })
                  }
                >
                  <option value="g">g</option>
                  <option value="ml">ml</option>
                  <option value="piece">pieces</option>
                </select>
              )}
            </Field>
          </div>
          <PriceLine draft={draft} />
        </EditorSection>
      </>
      <EditorLive
        draft={draft}
        food={food}
        source={origin?.source ?? food?.source}
        foods={foods}
        targets={targets}
      />
    </Editor>
  );
}

type SourceBandProps = Pick<PantryFood, "source" | "externalId">;

function SourceBand({ source, externalId }: SourceBandProps) {
  const { name, icon } = SOURCES[source];
  return (
    <div className={styles.srcband}>
      <Icon name={icon} />
      <p>
        <b>{name}</b>
        {externalId && (
          <>
            {` · ${source === "off" ? "barcode" : "food code"} `}
            <b>{externalId}</b>
          </>
        )}{" "}
        · values per 100 g. Edit anything; the source chip stays on the row.
      </p>
    </div>
  );
}

type NameHintProps = {
  draft: Draft;
  foods: PantryFood[];
  /** The ingredient being edited. */
  id: number | undefined;
  onFill: (food: IngredientCandidate) => void;
};

/** Under the name: CIQUAL can fill in the values, or an ingredient has a close name. */
function NameHint({ draft, foods, id, onFill }: NameHintProps) {
  const name = fold(draft.name.trim());
  const isBlank = !(draft.kcal + draft.carbs + draft.protein + draft.fat);
  const isLong = name.length >= 3;
  const search = useApi(
    isLong && isBlank && id === undefined ? ciqualUrl(name) : null,
    SearchAnswer,
  );
  const known = search.data?.items.find(isComplete);
  const close = foods.find((food) => {
    const other = fold(food.name);
    return (
      food.id !== id &&
      other !== name &&
      (other.includes(name) || name.includes(other))
    );
  });
  return (
    <p className={styles.namehint} aria-live="polite">
      {known ? (
        <>
          <Icon name="database" />
          <span>CIQUAL has “{known.name}”.</span>
          <button type="button" onClick={() => onFill(known)}>
            Fill in its values
          </button>
        </>
      ) : (
        isLong &&
        close && (
          <>
            <Icon name="ingredients" />
            <span>
              Close to <b>{close.name}</b>, already in your ingredients.
            </span>
          </>
        )
      )}
    </p>
  );
}

const Complete = z.object({
  kcal100g: z.number(),
  carbs100g: z.number(),
  protein100g: z.number(),
  fat100g: z.number(),
});
const isComplete = (food: IngredientCandidate) =>
  Complete.safeParse(food).success;

type KcalCheckProps = { draft: Draft; onUse: (kcal: string) => void };

/** Do the kcal match the macros? One button takes theirs. */
function KcalCheck({ draft, onUse }: KcalCheckProps) {
  const number = useNumber();
  const grams = useGrams();
  const macros = [draft.carbs, draft.protein, draft.fat].map(numberOf);
  const isReady = macros.every((value) => value >= 0);
  const { macroKcal, gap, isOff, kcal100g } = previewOf(draft);
  const isBlank = !draft.kcal.trim() || numberProblem("kcal", draft.kcal);
  const kcal = number(Math.round(macroKcal));
  const sum = (
    <code>
      {`4×${grams(macros[0]!)} + 4×${grams(macros[1]!)} + 9×${grams(macros[2]!)} = ${kcal}`}
    </code>
  );
  const share = `${gap < 0 ? "−" : "+"}${percent(Math.abs(gap), 1)}`;
  const look = !isReady ? styles.isIdle : isBlank || isOff ? styles.isOff : "";
  return (
    <div className={`${styles.atw} ${look}`} aria-live="polite">
      <span className={styles.atwIc}>
        <Icon
          name={
            !isReady ? "scale" : isBlank ? "flame" : isOff ? "alert" : "check"
          }
        />
      </span>
      <p>
        {!isReady ? (
          <>
            <b>kcal check.</b> Fill in the three macros and the kcal are checked
            against them: 4 kcal per g of carbs and protein, 9 per g of fat.
          </>
        ) : isBlank ? (
          <>
            <b>kcal is empty.</b> The macros give {kcal} kcal. {sum}
          </>
        ) : isOff ? (
          <>
            <b>
              {number(Math.round(kcal100g))} kcal is {share} off the macros.
            </b>{" "}
            They give {kcal} kcal. {sum} Alcohol, acids or polyols can explain a
            real gap.
          </>
        ) : (
          <>
            <b>kcal match the macros</b> ({share}). {sum}
          </>
        )}
      </p>
      {isReady && (isBlank || isOff) && (
        <button
          type="button"
          className={`${ui.btn} ${ui.btnSm} ${ui.btnGhost}`}
          onClick={() => onUse(numberText(Math.round(macroKcal)))}
        >
          Use {kcal} kcal
        </button>
      )}
    </div>
  );
}

function PriceLine({ draft }: { draft: Draft }) {
  const money = useEUR();
  const { costPer100g, proteinCost } = previewOf(draft);
  return (
    <p className={styles.pricecalc}>
      {costPer100g !== null ? (
        <>
          = <b>{money(Math.round(costPer100g))}</b> per 100 g
          {proteinCost !== null && (
            <>
              {" · "}
              <b>{money(Math.round(proteinCost))}</b> per 10 g of protein
            </>
          )}
        </>
      ) : draft.packQty.trim() && !draft.price.trim() ? (
        "The pack size is saved with a price."
      ) : (
        "Price and pack size give the cost per 100 g and per 10 g of protein."
      )}
    </p>
  );
}
