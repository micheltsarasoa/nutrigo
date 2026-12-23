import type { Coverage, GroceryScope, Ingredient } from "@nutrigo/shared";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { navigate } from "../../router.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { shortDate, weekRange } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import form from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import { plural } from "../shared/plural.ts";
import { Tag } from "./bits.tsx";
import { type CheckedMeal, packGrams } from "./fridge.ts";
import styles from "./FridgePage.module.css";
import { useText } from "./use-text.ts";

const openGroceries = { label: "Open groceries", disabled: false };

type BudgetProps = {
  isoWeek: string;
  days: string[];
  scope: GroceryScope;
  result: Coverage;
  foods: Map<number, Ingredient>;
  onFood: (id: number) => void;
  onClose: () => void;
};

/** How "Left to buy" is worked out. */
export function BudgetDialog({
  isoWeek,
  days,
  scope,
  result: { meals, needs, cost },
  foods,
  onFood,
  onClose,
}: BudgetProps) {
  const { amount, money } = useText();
  const unpriced = needs.flatMap(({ ingredientId }) => {
    const food = foods.get(ingredientId);
    return food && (food.priceCents == null || !packGrams(food))
      ? food.name
      : [];
  });
  const line = (name: string, value: string) => (
    <div>
      <span>{name}</span>
      <b>{value}</b>
    </div>
  );
  return (
    <Dialog
      className={form.isSm}
      icon="euro"
      title="Grocery budget"
      sub={`${weekRange(days)} · ${scope === "week" ? "Whole week" : "Remaining meals"}`}
      cancel={null}
      action={openGroceries}
      onSubmit={() => navigate(`/groceries/${isoWeek}`)}
      onClose={onClose}
    >
      <div className={`${form.dlgPad} ${styles.pad}`}>
        <div className={styles.calc}>
          {line("All planned ingredients", money(cost.whole))}
          {meals.some(({ isEaten }) => isEaten) &&
            line(
              "Already eaten",
              `−${money(cost.whole - cost.left - cost.saved)}`,
            )}
          {line("Covered by stock", `−${money(cost.saved)}`)}
          {line("Left to buy", money(cost.left))}
        </div>
        <div className={styles.callout}>
          <Icon name="groceries" />
          <span>
            We combine quantities across meals and subtract stock before
            rounding up to whole packs.
            {unpriced.length > 0 &&
              ` No price available for ${unpriced.join(", ")}. Excluded from estimates.`}
          </span>
        </div>
        <div>
          {needs
            .filter(({ toBuy }) => toBuy)
            .map(({ ingredientId, toBuy, packs, cents }) => {
              const food = foods.get(ingredientId)!;
              const pack =
                packs && packGrams(food)
                  ? ` · ${packs} × ${amount(food, packGrams(food)!, food.pricePackUnit!)}`
                  : "";
              return (
                <button
                  key={ingredientId}
                  type="button"
                  className={styles.details}
                  onClick={() => onFood(ingredientId)}
                >
                  <FoodThumb category={food.category} size="sm" />
                  <span>
                    <b>{food.name}</b>
                    <small>
                      {amount(food, toBuy)} short{pack}
                    </small>
                  </span>
                  {cents === null ? "No price" : money(cents)}
                  <Icon name="next" />
                </button>
              );
            })}
        </div>
      </div>
    </Dialog>
  );
}

type MealProps = {
  meal: CheckedMeal;
  isoWeek: string;
  foods: Map<number, Ingredient>;
  /** Food past its date still counts, with a warning. */
  isPast: (ingredientId: number) => boolean;
  onFood: (id: number) => void;
  onClose: () => void;
};

/** What a meal needs, and what is lacking. */
export function MealDialog({
  meal,
  isoWeek,
  foods,
  isPast,
  onFood,
  onClose,
}: MealProps) {
  const { amount } = useText();
  const { recipe, date, slot, servings, foods: lines, isEaten } = meal;
  const name = MEAL_NAMES[slot];
  return (
    <Dialog
      className={form.isSm}
      icon="recipes"
      title={recipe?.name ?? name}
      sub={`${shortDate(date)} · ${
        recipe
          ? `${name} · ${plural(servings, "serving")}`
          : plural(lines.length, "ingredient")
      }`}
      cancel={null}
      action={openGroceries}
      onSubmit={() => navigate(`/groceries/${isoWeek}`)}
      onClose={onClose}
    >
      <div className={`${form.dlgPad} ${styles.pad}`}>
        <div className={styles.callout}>
          <Icon name="plan" />
          {isEaten
            ? "Already eaten. Excluded from purchases."
            : "Stock is allocated in meal order. Earlier meals have priority."}
        </div>
        <div>
          {lines.map(({ ingredientId, grams, short }, i) => {
            const food = foods.get(ingredientId)!;
            return (
              <button
                key={i}
                type="button"
                className={styles.details}
                onClick={() => onFood(ingredientId)}
              >
                <FoodThumb category={food.category} size="sm" />
                <span>
                  <b>{food.name}</b>
                  <small>
                    {amount(food, grams)} needed
                    {!isEaten && short < grams && isPast(ingredientId) && (
                      <>
                        {" · "}
                        <strong className={styles.pastDate}>
                          past its date
                        </strong>
                      </>
                    )}
                  </small>
                </span>
                {isEaten ? (
                  <Tag>Eaten</Tag>
                ) : short ? (
                  <Tag kind="low">{amount(food, short)} short</Tag>
                ) : (
                  <Tag kind="good">Covered</Tag>
                )}
                <Icon name="next" />
              </button>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}
