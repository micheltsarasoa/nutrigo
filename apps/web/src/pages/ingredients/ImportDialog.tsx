import {
  IngredientCandidate,
  type Macros,
  type NutritionSource,
  NutritionSources,
} from "@nutrigo/shared";
import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { fold } from "../../shell/fold.ts";
import ui from "../../shell/ui.module.css";
import { categoryInfo } from "../shared/categories.ts";
import { energySplit, percent } from "../shared/day.ts";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import editor from "../shared/Editor.module.css";
import { Marked } from "../shared/Marked.tsx";
import nutrition from "../shared/Nutrition.module.css";
import { plural } from "../shared/plural.ts";
import { Rich } from "../shared/Rich.tsx";
import { SplitBar } from "../shared/SplitBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { useGrams } from "../shared/use-grams.ts";
import { SearchAnswer, searchUrl } from "./api.ts";
import { barcodeProblem } from "./barcode.ts";
import { CategoryChip } from "./bits.tsx";
import bits from "./bits.module.css";
import styles from "./Import.module.css";
import { type PantryFood, SOURCES } from "./pantry.ts";

type Props = {
  foods: PantryFood[];
  /** What it opens with. */
  start: { source: NutritionSource; query: string };
  onReview: (food: IngredientCandidate) => void;
  onNew: (name: string) => void;
  onOpen: (id: number) => void;
  onClose: () => void;
};

const TABS = [
  { source: "ciqual", name: "CIQUAL (ANSES)" },
  { source: "off", name: "Open Food Facts" },
] as const;
const isBarcode = (text: string) => /^[\d\s]+$/.test(text);

/** The ingredient that comes from the same place, or has the same name. */
const twinOf = (food: IngredientCandidate, foods: PantryFood[]) =>
  foods.find(
    ({ source, externalId, name }) =>
      (source === food.source && externalId === food.externalId) ||
      fold(name) === fold(food.name),
  );

/** `#imp-dialog` of the prototype: finds a food in CIQUAL or Open Food Facts. Nothing is saved here. */
export function ImportDialog({
  foods,
  start,
  onReview,
  onNew,
  onOpen,
  onClose,
}: Props) {
  const [wish, setSource] = useState(start.source);
  const on = useApi("/api/settings/nutrition-sources", NutritionSources);
  const tabs = TABS.filter((tab) => on.data?.[tab.source] ?? true);
  const source = tabs.some((tab) => tab.source === wish)
    ? wish
    : (tabs[0]?.source ?? wish);
  const [query, setQuery] = useState(start.query);
  /** Open Food Facts is far: it is asked on demand. */
  const [asked, setAsked] = useState("");
  const [refusal, setRefusal] = useState<string>();
  const [picked, setPicked] = useState<number | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const listId = useId();
  const isOff = source === "off";
  const wanted = (isOff ? asked : query).trim();
  const answer = useApi(
    wanted.length > 1 ? searchUrl(wanted, source) : null,
    SearchAnswer,
  );
  // While the next letter is searched, the last results stay.
  const [last, setLast] = useState(answer.data);
  if (answer.data && answer.data !== last) setLast(answer.data);
  const isWaiting = wanted.length > 1 && !answer.data && !answer.failed;
  const found = answer.data ?? (isWaiting && !isOff ? last : null);
  const items = found?.items ?? [];
  // A barcode has one product.
  const at = picked ?? (isOff && isBarcode(asked) && items.length ? 0 : null);
  const food = at === null ? null : (items[at] ?? null);
  const word = fold(query.trim()).split(/\s+/)[0]!;

  function search(text: string) {
    setQuery(text);
    setPicked(null);
    setRefusal(undefined);
    if (isOff) setAsked("");
  }
  function lookUp() {
    const text = query.trim();
    const code = text.replace(/\s/g, "");
    const problem = isBarcode(text)
      ? barcodeProblem(code)
      : text.length < 2
        ? "Type a name, or the digits under the bars."
        : undefined;
    setRefusal(problem);
    setPicked(null);
    if (problem) return;
    if (asked && answer.failed) answer.reload();
    setAsked(isBarcode(text) ? code : text);
  }
  function submit() {
    if (food) onReview(food);
    else if (isOff && (!asked || !items.length)) lookUp();
    else if (items.length) setPicked(0);
  }
  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !items.length) return;
    event.preventDefault();
    const next = Math.max(0, Math.min((at ?? 0) + step, items.length - 1));
    setPicked(next);
    document
      .getElementById(`${listId}-${next}`)
      ?.scrollIntoView({ block: "nearest" });
  }
  function changeSource(next: NutritionSource) {
    setSource(next);
    setPicked(null);
    setRefusal(undefined);
    setAsked("");
    setLast(null);
    field.current?.focus();
  }
  const byHand = isBarcode(query) ? "" : query.trim();
  const newButton = (
    <button type="button" className={ui.linkSm} onClick={() => onNew(byHand)}>
      {byHand ? `Create “${byHand}” by hand` : "Add it by hand"}
    </button>
  );
  const status = message();
  function message(): ReactNode {
    if (refusal) return <Rich text={refusal} />;
    if (answer.failed || found?.offUnavailable)
      return (
        <>
          {isOff
            ? "Open Food Facts doesn’t answer."
            : "Couldn’t search. Check the connection."}{" "}
          <button type="button" className={ui.linkSm} onClick={answer.reload}>
            Try again
          </button>
        </>
      );
    if (found?.manualOnly || !tabs.length)
      return (
        <>
          {tabs.length
            ? `${SOURCES[source].name} is turned off in your settings. `
            : "Both food databases are off in your settings. "}
          {newButton}
        </>
      );
    if (found && !items.length)
      return (
        <>
          {isOff && isBarcode(asked)
            ? `No product with barcode ${asked} on Open Food Facts yet. `
            : `No food matches “${wanted}”. Try a shorter word, in French. `}
          {newButton}
        </>
      );
    if (!found && !isWaiting)
      return isOff
        ? "Type a name, or the digits under the bars, then Look up. Open Food Facts is a crowd-sourced product database."
        : "Type at least two letters.";
  }
  const isError =
    Boolean(refusal) || answer.failed || Boolean(found?.offUnavailable);
  return (
    <Dialog
      className={styles.isImport}
      icon="import"
      title="Import an ingredient"
      sub="Values per 100 g from a food database · you review them before saving"
      headEnd={
        <div
          className={`${form.seg} ${styles.seg}`}
          role="group"
          aria-label="Source"
        >
          {tabs.map((tab) => (
            <button
              key={tab.source}
              type="button"
              aria-pressed={tab.source === source}
              onClick={() => changeSource(tab.source)}
            >
              {tab.name}
            </button>
          ))}
        </div>
      }
      footStart={
        <span className={editor.edfootHint}>
          {items.length > 0 && !isOff
            ? `${plural(items.length, "result")} · ↑ ↓ to move · Enter to pick`
            : isOff
              ? "Enter to look up"
              : "↑ ↓ to move · Enter to review"}
        </span>
      }
      action={{ label: "Review and add", icon: "arrow", disabled: !food }}
      onSubmit={submit}
      onClose={onClose}
    >
      <div className={styles.imp}>
        <div className={styles.impL}>
          <div className={styles.impTop}>
            <div className={isOff ? styles.bcrow : undefined}>
              <label className={ui.field}>
                <Icon name={isOff ? "barcode" : "search"} />
                <input
                  ref={field}
                  type="search"
                  role="combobox"
                  aria-label={isOff ? "Name or barcode" : "Search CIQUAL foods"}
                  aria-expanded={items.length > 0}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    at === null ? undefined : `${listId}-${at}`
                  }
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={
                    isOff
                      ? "Barcode, or a name: skyr…"
                      : "Search in French: pois, œuf, brocoli…"
                  }
                  value={query}
                  onChange={(event) => search(event.target.value)}
                  onKeyDown={(event) => {
                    // The button of the dialog is off until a food is picked: a browser then ignores Enter.
                    if (event.key !== "Enter") return onKeyDown(event);
                    event.preventDefault();
                    submit();
                  }}
                />
              </label>
              {isOff && (
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnPrimary}`}
                  onClick={lookUp}
                >
                  Look up
                </button>
              )}
            </div>
            {!isOff && (
              <p className={styles.impNote}>
                The French food composition table: <b>3 484 foods</b>, accents
                optional.
              </p>
            )}
          </div>
          {isOff && isWaiting && (
            <div className={styles.skel} role="status" aria-label="Looking up">
              <span className={styles.scanline} />
              <i />
              <i />
            </div>
          )}
          {status && (
            <p
              className={`${styles.bcmsg} ${isError ? styles.isErr : ""}`}
              role={isError ? "alert" : "status"}
            >
              {status}
            </p>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label="Results"
            className={`${form.results} ${styles.results}`}
          >
            {items.map((item, i) => (
              <Result
                key={`${item.externalId} ${i}`}
                id={`${listId}-${i}`}
                food={item}
                word={word}
                isPicked={i === at}
                isActive={i === (at ?? 0)}
                hasTwin={Boolean(twinOf(item, foods))}
                onPick={() => setPicked(i)}
                onReview={() => onReview(item)}
              />
            ))}
          </ul>
        </div>
        <div className={styles.impR} aria-live="polite">
          {food ? (
            <Preview food={food} twin={twinOf(food, foods)} onOpen={onOpen} />
          ) : (
            <div className={styles.pvempty}>
              <svg viewBox="0 0 120 96" fill="none" aria-hidden="true">
                <ellipse className={styles.a} cx="60" cy="60" rx="44" ry="28" />
                <path
                  className={styles.b}
                  d="M40 70V30h40v40M48 40h24M48 50h24M48 60h14"
                />
              </svg>
              <strong>{isOff ? "Look up a product" : "Pick a food"}</strong>
              <p>
                Its values per 100 g show here. You review them before anything
                is saved.
              </p>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

const macrosOf = (food: IngredientCandidate): Macros => ({
  kcal: food.kcal100g ?? 0,
  carbs: food.carbs100g ?? 0,
  protein: food.protein100g ?? 0,
  fat: food.fat100g ?? 0,
});

/** "Veggies · code 20047", or "Siggi’s · 3023290032282" */
const originOf = ({
  source,
  brand,
  category,
  externalId,
}: IngredientCandidate) =>
  source === "off"
    ? [brand, externalId].filter(Boolean).join(" · ")
    : `${categoryInfo(category ?? "others").name} · code ${externalId}`;

type ResultProps = {
  id: string;
  food: IngredientCandidate;
  word: string;
  isPicked: boolean;
  /** Enter picks it. */
  isActive: boolean;
  hasTwin: boolean;
  onPick: () => void;
  onReview: () => void;
};

function Result({
  id,
  food,
  word,
  isPicked,
  isActive,
  hasTwin,
  onPick,
  onReview,
}: ResultProps) {
  const number = useNumber();
  const grams = useGrams();
  const { kcal100g: kcal, protein100g: protein } = food;
  return (
    <li
      id={id}
      role="option"
      aria-selected={isPicked}
      className={`${styles.ires} ${isActive ? styles.isActive : ""}`}
      onClick={onPick}
      onDoubleClick={onReview}
    >
      <FoodThumb category={food.category ?? "others"} size="sm" />
      <b>
        <Marked text={food.name} word={word} />
      </b>
      <small>
        {originOf(food)}
        {hasTwin && (
          <>
            {" · "}
            <span className={styles.have}>in your ingredients</span>
          </>
        )}
      </small>
      <em>
        <b>{kcal == null ? "—" : number(Math.round(kcal))}</b>
        kcal{protein != null && ` · ${grams(protein)} g prot.`}
      </em>
    </li>
  );
}

type PreviewProps = {
  food: IngredientCandidate;
  twin: PantryFood | undefined;
  onOpen: (id: number) => void;
};

function Preview({ food, twin, onOpen }: PreviewProps) {
  const number = useNumber();
  const grams = useGrams();
  const { name, icon } = SOURCES[food.source];
  const category = food.category ?? "others";
  const macros = macrosOf(food);
  const line = (
    label: string,
    value: number | null | undefined,
    unit = "g",
  ) => (
    <>
      <span>{label}</span>
      <b>
        {value == null
          ? "—"
          : `${unit === "g" ? grams(value) : number(Math.round(value))} ${unit}`}
      </b>
    </>
  );
  return (
    <div className={styles.pv}>
      <div className={styles.pvHead}>
        <FoodThumb category={category} size="lg" />
        <div>
          <h3>{food.name}</h3>
          <p>{originOf(food)}</p>
        </div>
      </div>
      <div className={styles.pvChips}>
        <CategoryChip category={category} />
        <span
          className={`${bits.srcbig} ${food.source === "off" ? bits.srcOff : bits.srcCiqual}`}
        >
          <Icon name={icon} />
          {name}
        </span>
      </div>
      {twin && (
        <div className={styles.pvdup}>
          <Icon name="alert" />
          <span>
            You already have <b>{twin.name}</b>. Adding this makes a second one,
            with its own name.
          </span>
          <button
            type="button"
            className={ui.linkSm}
            onClick={() => onOpen(twin.id)}
          >
            Open it
          </button>
        </div>
      )}
      <div>
        <SplitBar nutrition={macros} />
      </div>
      <div className={`${nutrition.facts} ${styles.facts}`}>
        <div className={styles.tot}>
          {line("Energy", food.kcal100g, "kcal")}
        </div>
        <div>{line("Carbohydrates", food.carbs100g)}</div>
        <div className={nutrition.sub}>
          {line("of which sugars", food.sugars100g)}
        </div>
        <div>{line("Fibre", food.fibre100g)}</div>
        <div>{line("Protein", food.protein100g)}</div>
        <div>{line("Fat", food.fat100g)}</div>
        <div>{line("Sodium", food.sodiumMg100g, "mg")}</div>
        {food.packQty && (
          <div>
            <span>Pack</span>
            <b>
              {number(food.packQty)} {food.packUnit}
            </b>
          </div>
        )}
      </div>
      <p className={styles.muted}>
        {percent(energySplit(macros).protein, 1)} of its kcal from protein.
        Values per 100 g.
      </p>
    </div>
  );
}
