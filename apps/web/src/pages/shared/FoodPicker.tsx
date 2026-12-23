import { Fragment, type ReactNode, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { useOptions } from "../../shell/use-options.ts";
import ui from "../../shell/ui.module.css";
import styles from "./Dialog.module.css";
import {
  amountText,
  type Food,
  isRecipe,
  kcalPer,
  searchFoods,
} from "./foods.ts";
import { Marked } from "./Marked.tsx";
import { SourceTag } from "./SourceTag.tsx";

const FILTERS = [
  { label: "All", keep: () => true },
  { label: "Ingredients", keep: (food: Food) => !isRecipe(food) },
  { label: "Recipes", keep: isRecipe },
];

type Group = { title?: string; foods: Food[] };

type Props = {
  foods: Food[];
  /** Sorts the foods found under headings. */
  groupsOf: (found: Food[], searching: boolean) => Group[];
  recipesFirst?: boolean;
  thumbOf?: (food: Food) => ReactNode;
  picked: Food | undefined;
  onPick: (food: Food) => void;
};

/** The left half of the dialog: search, filter, and the list. */
export function FoodPicker({
  foods,
  groupsOf,
  recipesFirst = false,
  thumbOf = (food) => <FoodThumb category={food.category} size="sm" />,
  picked,
  onPick,
}: Props) {
  const number = useNumber();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]!);
  const word = query.trim().split(/\s+/)[0]!;

  const groups = groupsOf(
    searchFoods(foods, query).filter(filter.keep),
    word !== "",
  ).filter((group) => group.foods.length);
  const found = groups.flatMap((group) => group.foods);
  // Each heading goes before the first food of its group.
  const titleAt = new Map<number, string>();
  for (const { title, foods } of groups)
    if (title) titleAt.set(found.indexOf(foods[0]!), title);
  const options = useOptions(found.length, (i) => onPick(found[i]!));

  return (
    <div className={styles.picker}>
      <div className={styles.pickerTop}>
        <div className={ui.field}>
          <Icon name="search" />
          <input
            {...options.input}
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
          {(recipesFirst
            ? [FILTERS[0]!, FILTERS[2]!, FILTERS[1]!]
            : FILTERS
          ).map((choice) => (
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
            {titleAt.has(i) && (
              <li className={styles.resGroup} role="presentation">
                {titleAt.get(i)}
              </li>
            )}
            <li
              {...options.option(i)}
              aria-selected={food.key === picked?.key}
              className={`${styles.res} ${i === options.active ? styles.isActive : ""}`}
            >
              {thumbOf(food)}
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
