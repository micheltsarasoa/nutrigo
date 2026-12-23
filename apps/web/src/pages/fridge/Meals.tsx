import type { GroceryScope, Ingredient } from "@nutrigo/shared";
import { Fragment, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { shortDate } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { plural } from "../shared/plural.ts";
import { Empty, Tab, Tag } from "./bits.tsx";
import { type CheckedMeal, groupMeals } from "./fridge.ts";
import styles from "./FridgePage.module.css";

const TABS = {
  Upcoming: (meal: CheckedMeal) => !meal.isEaten,
  Ready: (meal: CheckedMeal) => !meal.isEaten && !meal.missing,
  All: () => true,
};
type TabName = keyof typeof TABS;

type Props = {
  meals: CheckedMeal[];
  foods: Map<number, Ingredient>;
  scope: GroceryScope;
  onOpen: (meal: CheckedMeal) => void;
  onPlan: () => void;
};

/** The week's meals: which ones can be cooked with what is at home. */
export function Meals({ meals, foods, scope, onOpen, onPlan }: Props) {
  const [picked, setPicked] = useState<TabName>("Upcoming");
  const tabs: TabName[] =
    scope === "week" ? ["Upcoming", "Ready", "All"] : ["Upcoming", "Ready"];
  const tab = tabs.includes(picked) ? picked : "Upcoming";
  const groups = groupMeals(meals);
  const shown = groups.filter(TABS[tab]);
  return (
    <div className={styles.panel}>
      <div className={styles.mealTabs}>
        {tabs.map((name) => (
          <Tab
            key={name}
            isOn={name === tab}
            count={groups.filter(TABS[name]).length}
            onClick={() => setPicked(name)}
          >
            {name}
          </Tab>
        ))}
      </div>
      {shown.map((meal, i) => (
        <Fragment key={meal.id}>
          {meal.date !== shown[i - 1]?.date && (
            <h3 className={styles.dayline}>{shortDate(meal.date)}</h3>
          )}
          <MealRow meal={meal} foods={foods} onOpen={() => onOpen(meal)} />
        </Fragment>
      ))}
      {!shown.length && (
        <Empty
          title="No meals here"
          text={
            tab === "Ready"
              ? "Some ingredients are still missing."
              : "Add a meal to this week’s plan."
          }
          action="View plan"
          onAction={onPlan}
        />
      )}
    </div>
  );
}

type RowProps = {
  meal: CheckedMeal;
  foods: Map<number, Ingredient>;
  onOpen: () => void;
};

function MealRow({ meal, foods, onOpen }: RowProps) {
  const { recipe, foods: lines, slot, missing } = meal;
  const names = lines.map(
    ({ ingredientId }) => foods.get(ingredientId)?.name ?? "",
  );
  const more = names.length > 2 ? ` +${names.length - 2}` : "";
  return (
    <button type="button" className={styles.recipe} onClick={onOpen}>
      <span aria-hidden="true">
        {recipe ? (
          <DishDrawing drawing={recipe.drawing} meal={recipe.mealType} />
        ) : (
          <FoodThumb
            category={foods.get(lines[0]!.ingredientId)?.category ?? null}
          />
        )}
      </span>
      <span>
        <b>{recipe?.name ?? names.slice(0, 2).join(" & ") + more}</b>
        <small>
          {MEAL_NAMES[slot]} ·{" "}
          {recipe
            ? plural(meal.servings, "serving")
            : plural(lines.length, "ingredient")}
        </small>
        {meal.isEaten ? (
          <Tag>Eaten</Tag>
        ) : missing ? (
          <Tag kind="low">{missing} missing</Tag>
        ) : (
          <Tag kind="ready">Ready</Tag>
        )}
      </span>
      <Icon name="next" />
    </button>
  );
}
