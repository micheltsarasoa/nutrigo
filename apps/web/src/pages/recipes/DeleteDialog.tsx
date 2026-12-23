import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { isoWeekOf } from "@nutrigo/shared";
import { shortDate } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { Dialog } from "../shared/Dialog.tsx";
import form from "../shared/Dialog.module.css";
import { DishTile } from "../shared/DishThumb.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { plural } from "../shared/plural.ts";
import panel from "../shared/Panel.module.css";
import styles from "./Dialogs.module.css";
import { type LibraryRecipe, when } from "./library.ts";

type Props = {
  recipes: LibraryRecipe[];
  today: string;
  saving: boolean;
  problem: string | null;
  onDelete: () => void;
  onClose: () => void;
};

/** `#del-dialog` of the prototype: says which planned meals go with the recipes. */
export function DeleteDialog({
  recipes,
  today,
  saving,
  problem,
  onDelete,
  onClose,
}: Props) {
  const one = recipes.length === 1 ? recipes[0]! : null;
  const eaten = recipes.reduce((sum, r) => sum + r.eatenCount, 0);
  const meals = recipes.flatMap(({ plannedMeals, name }) =>
    plannedMeals.map((meal) => ({
      ...meal,
      name,
      text:
        isoWeekOf(meal.date) === isoWeekOf(today)
          ? when(meal, today)
          : `${shortDate(meal.date)} ${MEAL_NAMES[meal.slot].toLowerCase()}`,
    })),
  );
  return (
    <Dialog
      className={form.isSm}
      danger
      icon="trash"
      title={
        one ? `Delete “${one.name}”?` : `Delete ${recipes.length} recipes?`
      }
      sub="You can undo for 5 seconds"
      cancel="Keep"
      action={{
        label: one ? "Delete" : `Delete ${recipes.length}`,
        icon: "trash",
        disabled: saving,
      }}
      problem={problem}
      onSubmit={onDelete}
      onClose={onClose}
    >
      <div className={form.dlgPad}>
        <div className={styles.delbody}>
          <div className={styles.delhead}>
            <span className={styles.stack}>
              {recipes.slice(0, 5).map(({ id, drawing, mealTypes }) => (
                <DishTile
                  key={id}
                  drawing={drawing}
                  meal={mealTypes[0]!}
                  size="sm"
                />
              ))}
            </span>
            <p>
              {one
                ? `${plural(one.foods?.length ?? 0, "ingredient")}${one.favourite ? ", one of your favourites" : ""}.`
                : namesOf(recipes)}
            </p>
          </div>
          {meals.length ? (
            <div className={styles.delwarn}>
              <span>
                <b>Used in {plural(meals.length, "planned meal")}:</b>
                {one && ` ${meals.map(({ text }) => text).join(", ")}.`}
              </span>
              {!one && (
                <div className={styles.chips}>
                  {meals.map(({ slot, text, name }, i) => (
                    <span
                      key={i}
                      className={`${panel.uchip} ${MEAL_COLOUR[slot]}`}
                    >
                      <i />
                      {text} · {name}
                    </span>
                  ))}
                </div>
              )}
              <small>
                Deleting also takes {meals.length === 1 ? "it" : "them"} off the
                plan.
                {eaten > 0 &&
                  ` ${plural(eaten, "meal")} already eaten stay in your history.`}
              </small>
            </div>
          ) : (
            <div className={styles.delok}>
              <Icon name="check" />
              <span>
                {one ? "It is" : "They are"} not in your plan
                {eaten > 0 &&
                  `; ${plural(eaten, "eaten meal")} stay in your history`}
                .
              </span>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

const namesOf = (recipes: LibraryRecipe[]) =>
  recipes
    .slice(0, 4)
    .map(({ name }) => name)
    .join(", ") +
  (recipes.length > 4 ? ` and ${recipes.length - 4} more.` : ".");
