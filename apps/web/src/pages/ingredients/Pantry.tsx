import { Category } from "@nutrigo/shared";
import type { ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import banner from "../shared/Banner.module.css";
import { categoryInfo } from "../shared/categories.ts";
import tools from "../shared/ListTools.module.css";
import { MenuButton } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import {
  COLUMN_KEYS,
  type ColumnKey,
  columnOf,
  type Filters,
  filterFoods,
  filterWords,
  isFiltered,
  NO_FILTER,
  type PantryFood,
  type Sort,
  sortName,
  SORTS,
  type TagKey,
  TAGS,
} from "./pantry.ts";
import styles from "./Table.module.css";

type Props = {
  foods: PantryFood[];
  /** How many the filters keep. */
  count: number;
  filters: Filters;
  onFilters: (change: Partial<Filters>) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  isCompact: boolean;
  onCompact: (compact: boolean) => void;
  hidden: ReadonlySet<ColumnKey>;
  onHide: (hidden: ReadonlySet<ColumnKey>) => void;
  /** `name` when the search found nothing. */
  onNew: (name?: string) => void;
  /** `query` when the search found nothing. */
  onImport: (query?: string) => void;
  /** The table. */
  children: ReactNode;
};

const ROWS = [
  { name: "Comfortable rows", icon: "large-rows", compact: false },
  { name: "Compact rows", icon: "rows", compact: true },
] as const;

/** The table of the ingredients, with its filters, its sort and its columns. */
export function Pantry({
  foods,
  count,
  filters,
  onFilters,
  sort,
  onSort,
  isCompact,
  onCompact,
  hidden,
  onHide,
  onNew,
  onImport,
  children,
}: Props) {
  const { query, category, tags } = filters;
  const words = filterWords(filters);
  const ofAnyCategory = filterFoods(foods, { ...filters, category: null });
  const clearFilters = () => onFilters(NO_FILTER);
  function toggle(tag: TagKey) {
    const next = new Set(tags);
    if (!next.delete(tag)) next.add(tag);
    onFilters({ tags: next });
  }
  function toggleColumn(key: ColumnKey) {
    const next = new Set(hidden);
    if (!next.delete(key)) next.add(key);
    onHide(next);
  }
  return (
    <section className={tools.lhead} aria-labelledby="table-title">
      <h2 className={ui.srOnly} id="table-title">
        Ingredient table
      </h2>
      <div className={tools.ltools}>
        <div className={tools.tabs} role="group" aria-label="Category">
          {[null, ...Category.options].map((option) => (
            <button
              key={option}
              type="button"
              className={tools.tab}
              aria-pressed={category === option}
              onClick={() => onFilters({ category: option })}
            >
              {option && <Icon name={`food-${option}`} />}
              {option ? categoryInfo(option).name : "All"}{" "}
              <span>
                {
                  ofAnyCategory.filter(
                    (food) => !option || food.category === option,
                  ).length
                }
              </span>
            </button>
          ))}
        </div>
        <div className={tools.fchips} role="group" aria-label="Filters">
          {(Object.keys(TAGS) as TagKey[]).map((tag) => (
            <button
              key={tag}
              type="button"
              className={`${tools.fchip} ${styles.fchip} ${tag === "check" ? styles.fchipWarn : ""}`}
              aria-pressed={tags.has(tag)}
              onClick={() => toggle(tag)}
            >
              <Icon name={TAGS[tag].icon} />
              {TAGS[tag].name}{" "}
              <span className={styles.n}>
                {foods.filter(TAGS[tag].has).length}
              </span>
            </button>
          ))}
        </div>
        <span className={tools.ltoolsSp} />
        <div className={tools.vseg} role="group" aria-label="Row height">
          {ROWS.map(({ name, icon, compact }) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={isCompact === compact}
              aria-keyshortcuts={isCompact === compact ? undefined : "V"}
              onClick={() => compact !== isCompact && onCompact(compact)}
            >
              <Icon name={icon} />
            </button>
          ))}
        </div>
        <MenuButton
          className={`${tools.sortbtn} ${styles.colbtn}`}
          label="Columns"
          items={COLUMN_KEYS.filter((key) => columnOf(key).isOptional).map(
            (key) => {
              const { name, unit } = columnOf(key);
              return {
                label: unit ? `${name} (${unit})` : name,
                icon: hidden.has(key) ? "blank" : "check",
                run: () => toggleColumn(key),
              };
            },
          )}
        >
          <Icon name="columns" />
          Columns
        </MenuButton>
      </div>
      <div className={tools.lbar}>
        <p className={tools.resline} aria-live="polite">
          {foods.length > 0 && (
            <span>
              <b>{count}</b> of {plural(foods.length, "ingredient")}
              {query.trim() && ` matching “${query.trim()}”`}
              {words && ` · ${words}`} · per 100 g
            </span>
          )}
          {isFiltered(filters) && (
            <button type="button" className={ui.linkSm} onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </p>
        <div className={tools.ltoolsEnd}>
          <MenuButton
            className={tools.sortbtn}
            label={`Sort: ${sortName(sort)}`}
            title="Sort the table"
            items={SORTS.map((option) => ({
              label: sortName(option),
              icon: sortName(option) === sortName(sort) ? "check" : "sort",
              run: () => onSort(option),
            }))}
          >
            <Icon name="sort" />
            Sort <b>{sortName(sort)}</b>
          </MenuButton>
        </div>
      </div>
      <div className={styles.tcard}>
        {children}
        {!count && (
          <Empty
            query={query.trim()}
            words={words}
            isPantryEmpty={!foods.length}
            onClear={clearFilters}
            onNew={onNew}
            onImport={onImport}
          />
        )}
        <Foot />
      </div>
    </section>
  );
}

/** What the colours and the triangle mean. */
const Foot = () => (
  <div className={styles.tfoot}>
    <span>Per 100 g · double-click a number to edit it</span>
    <span>
      <i className={styles.h1} />
      cheap protein
    </span>
    <span>
      <i className={styles.h4} />
      pricey protein
    </span>
    <span>
      <span className={styles.kflag}>
        <Icon name="alert" />
      </span>
      kcal and macros disagree by more than 15%
    </span>
  </div>
);

type EmptyProps = {
  query: string;
  words: string;
  isPantryEmpty: boolean;
  onClear: () => void;
  onNew: (name?: string) => void;
  onImport: (query?: string) => void;
};

const Empty = ({
  query,
  words,
  isPantryEmpty,
  onClear,
  onNew,
  onImport,
}: EmptyProps) => (
  <div className={styles.tempty}>
    <div className={tools.lempty}>
      <svg
        viewBox="0 0 120 96"
        fill="none"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <ellipse className={tools.a} cx="60" cy="60" rx="46" ry="28" />
        <path
          className={tools.b}
          d="M26 46h68v14a22 22 0 0 1-22 22H48a22 22 0 0 1-22-22z"
        />
        <path
          stroke="currentColor"
          strokeLinecap="round"
          d="M20 46h80M50 34c0-5 4-6 4-11M66 34c0-5 4-6 4-11"
        />
      </svg>
      <strong>
        {isPantryEmpty
          ? "No ingredients yet"
          : `No ingredients match${query && ` “${query}”`}`}
      </strong>
      <p>
        {isPantryEmpty
          ? "Add what you cook with, per 100 g. Or import it from CIQUAL or Open Food Facts."
          : `${words && `Filtered on ${words}. `}Check the spelling, loosen a filter${query && ", or find it in CIQUAL"}.`}
      </p>
      <div className={banner.bannerActs}>
        {!isPantryEmpty && (
          <button
            type="button"
            className={`${ui.btn} ${ui.btnGhost}`}
            onClick={onClear}
          >
            <Icon name="close" />
            Clear filters
          </button>
        )}
        {(isPantryEmpty || query) && (
          <>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnGhost}`}
              onClick={() => onImport(query)}
            >
              <Icon name={isPantryEmpty ? "import" : "database"} />
              {isPantryEmpty ? "Import" : `Search CIQUAL for “${query}”`}
            </button>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnPrimary}`}
              onClick={() => onNew(query)}
            >
              <Icon name="add" />
              {isPantryEmpty ? "New ingredient" : `Create “${query}”`}
            </button>
          </>
        )}
      </div>
    </div>
  </div>
);
