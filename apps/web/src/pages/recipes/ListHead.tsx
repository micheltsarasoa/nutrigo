import { Icon } from "../../design-system/atoms/Icon/index.ts";
import type { Sort } from "./library.ts";
import styles from "./RecipeCard.module.css";

const COLUMNS: { name: string; sort?: Sort }[] = [
  { name: "Recipe", sort: "name" },
  { name: "Meals" },
  { name: "kcal", sort: "kcal" },
  { name: "Macros / serving", sort: "protein" },
  { name: "Time", sort: "time" },
  { name: "Health", sort: "health" },
  { name: "Plan / cooked", sort: "cooked" },
];

type Props = { sort: Sort; onSort: (sort: Sort) => void };

/** The titles of the columns. A click sorts. */
export const ListHead = ({ sort, onSort }: Props) => (
  <div className={styles.rrHead} role="group" aria-label="Sort by">
    {COLUMNS.map(({ name, sort: key }) => (
      <span key={name}>
        {key ? (
          <button
            type="button"
            aria-pressed={sort === key}
            onClick={() => onSort(key)}
          >
            {name}
            {sort === key && <Icon name="sort" />}
          </button>
        ) : (
          name
        )}
      </span>
    ))}
  </div>
);
