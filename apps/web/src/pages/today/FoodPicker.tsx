import { Fragment, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { useOptions } from "../../shell/use-options.ts";
import ui from "../../shell/ui.module.css";
import styles from "./EntryDialog.module.css";
import {
  amountText,
  type Food,
  isRecipe,
  kcalPer,
  searchFoods,
} from "./foods.ts";
import { Marked } from "../shared/Marked.tsx";
import { SourceTag } from "./SourceTag.tsx";

const FILTERS = [
  { label: "All", keep: () => true },
  { label: "Ingredients", keep: (food: Food) => !isRecipe(food) },
  { label: "Recipes", keep: isRecipe },
];

type Props = {
  foods: Food[];
  recent: Food[];
  picked: Food | undefined;
  autoFocus: boolean;
  onPick: (food: Food) => void;
};

/** The left half of the dialog: search, filter, and the list. */
export function FoodPicker({
  foods,
  recent,
  picked,
  autoFocus,
  onPick,
}: Props) {
  const number = useNumber();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]!);
  const word = query.trim().split(/\s+/)[0]!;

  const latest = word ? [] : recent.filter(filter.keep).slice(0, 6);
  const others = searchFoods(foods, query).filter(
    (food) => filter.keep(food) && !latest.includes(food),
  );
  const found = [...latest, ...others];
  const options = useOptions(found.length, (i) => onPick(found[i]!));

  return (
    <div className={styles.picker}>
      <div className={styles.pickerTop}>
        <div className={ui.field}>
          <Icon name="search" />
          <input
            {...options.input}
            autoFocus={autoFocus}
            aria-label="Search foods and recipes"
            placeholder="Search Skyr, lentilles, dahl…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              options.reset();
            }}
          />
        </div>
        <div className={styles.seg} role="group" aria-label="Filter">
          {FILTERS.map((choice) => (
            <button
              key={choice.label}
              type="button"
              aria-pressed={choice === filter}
              onClick={() => {
                setFilter(choice);
                options.reset();
              }}
            >
              {choice.label}
            </button>
          ))}
        </div>
      </div>
      <ul
        {...options.list}
        className={styles.results}
        aria-label="Foods and recipes"
      >
        {found.map((food, i) => (
          <Fragment key={food.key}>
            {!word && (i === 0 || i === latest.length) && (
              <li className={styles.resGroup} role="presentation">
                {i < latest.length ? "Recent" : "All foods and recipes"}
              </li>
            )}
            <li
              {...options.option(i)}
              aria-selected={food.key === picked?.key}
              className={`${styles.res} ${i === options.active ? styles.isActive : ""}`}
            >
              <FoodThumb category={food.category} size="sm" />
              <span className={styles.resBody}>
                <span className={styles.resName}>
                  <Marked text={food.name} word={word} />
                </span>
                <span className={styles.resMeta}>
                  <SourceTag food={food} />
                  {kcalPer(food, number)}
                </span>
              </span>
              <span className={styles.resPortion}>
                {amountText(food, food.usual, number)}
              </span>
            </li>
          </Fragment>
        ))}
      </ul>
      {!found.length && (
        <p className={styles.resultsEmpty} role="status">
          No match for “{query}”.
          <br />
          <a href="/ingredients/new">Create an ingredient</a>
        </p>
      )}
    </div>
  );
}
