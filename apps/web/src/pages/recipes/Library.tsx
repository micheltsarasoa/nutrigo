import { MealType } from "@nutrigo/shared";
import type { KeyboardEvent, ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import banner from "../shared/Banner.module.css";
import { MEAL_NAMES } from "../shared/day.ts";
import tools from "../shared/ListTools.module.css";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { MenuButton } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { ListHead } from "./ListHead.tsx";
import {
  type Filters,
  filterRecipes,
  filterWords,
  isFiltered,
  type LibraryRecipe,
  NO_FILTER,
  type Sort,
  SORTS,
  type TagKey,
  TAG_ICONS,
  TAGS,
} from "./library.ts";
import styles from "./Library.module.css";

type Props = {
  recipes: LibraryRecipe[];
  /** How many the filters keep. */
  count: number;
  filters: Filters;
  onFilters: (change: Partial<Filters>) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  isList: boolean;
  /** `name` when the search found nothing. */
  onNew: (name?: string) => void;
  /** The cards. */
  children: ReactNode;
};

/** The library: its filters and sort, then the cards. */
export function Library({
  recipes,
  count,
  filters,
  onFilters,
  sort,
  onSort,
  isList,
  onNew,
  children,
}: Props) {
  const { query, meal, tags } = filters;
  const words = filterWords(filters);
  const ofAnyMeal = filterRecipes(recipes, { ...filters, meal: null });
  const clearFilters = () => onFilters(NO_FILTER);
  function toggle(tag: TagKey) {
    const next = new Set(tags);
    if (!next.delete(tag)) next.add(tag);
    onFilters({ tags: next });
  }
  return (
    <section className={tools.lhead} aria-labelledby="library-title">
      <h2 className={ui.srOnly} id="library-title">
        Library
      </h2>
      <div className={`${tools.ltools} ${styles.ltools}`}>
        <div className={tools.tabs} role="group" aria-label="Meal type">
          {[null, ...MealType.options].map((option) => (
            <button
              key={option}
              type="button"
              className={`${tools.tab} ${option ? MEAL_COLOUR[option] : ""}`}
              aria-pressed={meal === option}
              onClick={() => onFilters({ meal: option })}
            >
              {option && <i aria-hidden="true" />}
              {option ? MEAL_NAMES[option] : "All"}{" "}
              <span>
                {
                  ofAnyMeal.filter(
                    (r) => !option || r.mealTypes.includes(option),
                  ).length
                }
              </span>
            </button>
          ))}
        </div>
        <div className={styles.fchips} role="group" aria-label="Filters">
          {(Object.keys(TAGS) as TagKey[]).map((tag) => (
            <button
              key={tag}
              type="button"
              className={`${tools.fchip} ${tag === "favourite" ? styles.fchipFav : ""}`}
              aria-pressed={tags.has(tag)}
              onClick={() => toggle(tag)}
            >
              <Icon name={TAG_ICONS[tag]} />
              {TAGS[tag].name}
            </button>
          ))}
        </div>
      </div>
      <div className={tools.lbar}>
        <p className={tools.resline} aria-live="polite">
          {recipes.length > 0 && (
            <span>
              <b>{count}</b> of {plural(recipes.length, "recipe")}
              {query.trim() && ` matching “${query.trim()}”`}
              {words && ` · ${words}`}
            </span>
          )}
          {isFiltered(filters) && (
            <button type="button" className={ui.linkSm} onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </p>
        <div className={styles.ltoolsEnd}>
          <MenuButton
            className={tools.sortbtn}
            label={`Sort: ${SORTS[sort].short}`}
            title="Sort by"
            items={(Object.keys(SORTS) as Sort[]).map((key) => ({
              label: SORTS[key].name,
              icon: key === sort ? "check" : "sort",
              run: () => onSort(key),
            }))}
          >
            <Icon name="sort" />
            Sort <b>{SORTS[sort].short}</b>
          </MenuButton>
        </div>
      </div>
      {isList && count > 0 && <ListHead sort={sort} onSort={onSort} />}
      {count ? (
        <ul
          className={`${styles.lib} ${isList ? styles.isList : ""}`}
          aria-label="Recipes"
          onKeyDown={moveFocus}
        >
          {children}
        </ul>
      ) : (
        <Empty
          query={query.trim()}
          words={words}
          isLibraryEmpty={!recipes.length}
          onClear={clearFilters}
          onNew={onNew}
        />
      )}
    </section>
  );
}

/** The arrows go from card to card. ↑ on the first line goes back to the search. */
function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const cards = [
    ...event.currentTarget.querySelectorAll<HTMLElement>("[data-card]"),
  ];
  const at = cards.indexOf(event.target as HTMLElement);
  if (at < 0) return;
  const top = (card: HTMLElement) => card.getBoundingClientRect().top;
  const perLine = cards.filter(
    (card) => Math.abs(top(card) - top(cards[0]!)) < 4,
  ).length;
  const to = {
    ArrowRight: at + 1,
    ArrowLeft: at - 1,
    ArrowDown: at + perLine,
    ArrowUp: at - perLine,
  }[event.key];
  if (to === undefined) return;
  event.preventDefault();
  if (to < 0 && event.key === "ArrowUp")
    document.querySelector<HTMLElement>("main input[type=search]")?.focus();
  else cards[to]?.focus();
}

type EmptyProps = {
  query: string;
  words: string;
  isLibraryEmpty: boolean;
  onClear: () => void;
  onNew: (name?: string) => void;
};

const Empty = ({
  query,
  words,
  isLibraryEmpty,
  onClear,
  onNew,
}: EmptyProps) => (
  <div className={`${tools.lempty} ${styles.lempty}`}>
    <svg viewBox="0 0 120 96" fill="none" strokeWidth="1.8" aria-hidden="true">
      <ellipse className={tools.a} cx="60" cy="58" rx="46" ry="30" />
      <path className={tools.b} d="M20 50h80a40 32 0 0 1-80 0z" />
      <path
        stroke="currentColor"
        strokeLinecap="round"
        d="M46 36c0-5 4-6 4-11M60 36c0-5 4-6 4-11M74 36c0-5 4-6 4-11M44 84h32"
      />
    </svg>
    <strong>
      {isLibraryEmpty
        ? "Your library is empty"
        : `No recipe matches ${query ? `“${query}”` : "these filters"}`}
    </strong>
    <p>
      {isLibraryEmpty
        ? "Add the dishes you cook every week. Nutrition is computed from the ingredients, per serving."
        : `${words && `Filtered on ${words}. `}Loosen a filter, or create it now: nutrition fills in as you add ingredients.`}
    </p>
    <div className={banner.bannerActs}>
      {!isLibraryEmpty && (
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost}`}
          onClick={onClear}
        >
          <Icon name="close" />
          Clear filters
        </button>
      )}
      {(isLibraryEmpty || query) && (
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary}`}
          onClick={() => onNew(query)}
        >
          <Icon name="add" />
          {isLibraryEmpty ? "New recipe" : `Create “${query}”`}
        </button>
      )}
    </div>
  </div>
);
