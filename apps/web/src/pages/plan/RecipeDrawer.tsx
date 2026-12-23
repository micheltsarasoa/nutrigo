import { MealType, type RecipeSummary } from "@nutrigo/shared";
import { useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { fold } from "../../shell/fold.ts";
import ui from "../../shell/ui.module.css";
import { MEAL_NAMES } from "../shared/day.ts";
import { Marked } from "../shared/Marked.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { RECIPE_DRAG } from "./drag.ts";
import styles from "./RecipeDrawer.module.css";

/** At least a quarter of the kcal comes from protein. */
const isHighProtein = (recipe: RecipeSummary) =>
  (recipe.proteinPerServing ?? 0) * 4 >= recipe.kcalPerServing * 0.25;
const isQuick = ({ totalMin }: RecipeSummary) =>
  totalMin !== null && totalMin < 20;

/** "25 min", "1 h 15" */
const duration = (minutes: number) =>
  minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60 || ""}`.trim();

type Props = {
  open: boolean;
  recipes: RecipeSummary[];
  /** The recipe waiting for a slot. */
  placing: RecipeSummary | null;
  onPlace: (recipe: RecipeSummary | null) => void;
  onAdd: (recipe: RecipeSummary) => void;
  onClose: () => void;
};

/** The recipes, docked at the bottom, to drag onto the board. */
export function RecipeDrawer({
  open,
  recipes,
  placing,
  onPlace,
  onAdd,
  onClose,
}: Props) {
  const number = useNumber();
  const [query, setQuery] = useState("");
  const [meal, setMeal] = useState<MealType | null>(null);
  const [highProtein, setHighProtein] = useState(false);
  const [quick, setQuick] = useState(false);
  const [veggie, setVeggie] = useState(false);
  const words = fold(query).split(/\s+/);
  const byMeal = MealType.options.flatMap((option) =>
    recipes.filter((recipe) => recipe.mealTypes[0] === option),
  );
  const found = byMeal.filter(
    (recipe) =>
      (!meal || recipe.mealTypes.includes(meal)) &&
      (!highProtein || isHighProtein(recipe)) &&
      (!quick || isQuick(recipe)) &&
      (!veggie || recipe.isVeggie) &&
      words.every((word) => fold(recipe.name).includes(word)),
  );
  return (
    <aside
      className={`${styles.dock} ${open ? styles.isOpen : ""}`}
      aria-label="Recipe drawer"
      inert={!open}
    >
      <div className={styles.dockSide}>
        <div className={styles.dockHead}>
          <h2>
            Recipes<span>· {found.length}</span>
          </h2>
          <button
            type="button"
            className={ui.iconBtn}
            aria-label="Close recipe drawer"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        <label className={`${ui.field} ${styles.field}`}>
          <Icon name="search" />
          <span className={ui.srOnly}>Search recipes</span>
          <input
            type="search"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search dahl, quiche…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className={styles.fchips} role="group" aria-label="Filters">
          {[null, ...MealType.options].map((option) => (
            <button
              key={option}
              type="button"
              className={styles.fchip}
              aria-pressed={meal === option}
              onClick={() => setMeal(option)}
            >
              {option ? MEAL_NAMES[option] : "All"}
            </button>
          ))}
          <button
            type="button"
            className={styles.fchip}
            aria-pressed={highProtein}
            onClick={() => setHighProtein(!highProtein)}
          >
            <Icon name="food-protein" />
            High protein
          </button>
          <button
            type="button"
            className={styles.fchip}
            aria-pressed={quick}
            onClick={() => setQuick(!quick)}
          >
            <Icon name="bolt" />
            Under 20 min
          </button>
          <button
            type="button"
            className={styles.fchip}
            aria-pressed={veggie}
            onClick={() => setVeggie(!veggie)}
          >
            <Icon name="ingredients" />
            Veggie
          </button>
        </div>
        <p className={styles.dockHint}>
          Drag a recipe onto a slot, or press Enter on it, then pick a slot.
        </p>
      </div>
      <ul className={styles.tiles} aria-label="Recipes">
        {found.map((recipe) => {
          const { id, name, kcalPerServing, totalMin } = recipe;
          const colour = meal ?? recipe.mealTypes[0]!;
          const armed = placing?.id === id;
          return (
            <li
              key={id}
              className={`${styles.rt} ${MEAL_COLOUR[colour]} ${armed ? styles.isArmed : ""}`}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "copy";
                event.dataTransfer.setData(RECIPE_DRAG, String(id));
              }}
            >
              <button
                type="button"
                className={styles.rtPick}
                aria-pressed={armed}
                onClick={() => onPlace(armed ? null : recipe)}
              >
                <span className={styles.rtArt}>
                  <DishDrawing drawing={recipe.drawing} meal={colour} />
                </span>
                <span className={styles.rtBody}>
                  <span className={styles.rtName}>
                    <Marked text={name} word={words[0]!} />
                  </span>
                  <span className={styles.rtMeta}>
                    <b>{number(Math.round(kcalPerServing))}</b> kcal
                    {totalMin !== null && ` · ${duration(totalMin)}`}
                  </span>
                  <span className={styles.rtTags}>
                    {isHighProtein(recipe) && (
                      <span className={styles.tHp} title="High protein">
                        <Icon name="food-protein" />
                      </span>
                    )}
                    {recipe.isVeggie && (
                      <span className={styles.tVeg} title="Veggie">
                        <Icon name="ingredients" />
                      </span>
                    )}
                    {isQuick(recipe) && (
                      <span className={styles.tQuick} title="Under 20 min">
                        <Icon name="bolt" />
                      </span>
                    )}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className={styles.rtAdd}
                aria-label={`Add ${name} with options`}
                onClick={() => onAdd(recipe)}
              >
                <Icon name="add" />
              </button>
            </li>
          );
        })}
        {!found.length && (
          <li className={styles.tilesEmpty}>
            No recipe matches these filters.
          </li>
        )}
      </ul>
    </aside>
  );
}
