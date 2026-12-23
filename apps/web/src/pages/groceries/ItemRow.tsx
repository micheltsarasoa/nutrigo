import type { ItemPatch, ShoppingItem } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { percent } from "../shared/day.ts";
import { DishDrawing } from "../shared/DishDrawing.tsx";
import { Marked } from "../shared/Marked.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { plural } from "../shared/plural.ts";
import { categoryInfo } from "./categories.ts";
import styles from "./List.module.css";
import {
  kcalOf,
  nextQuantity,
  ownChangeOf,
  packsOf,
  piecesOf,
  type Status,
  statusOf,
} from "./list.ts";
import { PriceInput } from "./PriceInput.tsx";
import { useAmounts } from "./use-amounts.ts";

const STATUS: Record<Status, { label: string; icon: IconName; row: string }> = {
  pending: { label: "Pending", icon: "time", row: styles.stPending! },
  bought: { label: "Purchased", icon: "check", row: styles.stBought! },
  home: { label: "At home", icon: "home", row: styles.stHome! },
};

type Props = {
  item: ShoppingItem;
  /** Its place in the list: the rows appear one after the other. */
  position: number;
  /** The searched word, in green in the name. */
  word: string;
  onChange: (patch: ItemPatch) => void;
};

export function ItemRow({ item, position, word, onChange }: Props) {
  const { number, signedMoney } = useAmounts();
  const { label, estCostCents: estimate, actualCostCents: paid } = item;
  const kcal = kcalOf(item);
  const status = STATUS[statusOf(item)];
  const gap = paid !== null && estimate !== null ? paid - estimate : 0;
  return (
    <tr
      className={`${styles.grow} ${status.row}`}
      style={{ "--i": position } as CSSProperties}
    >
      <td className={styles.cTick}>
        <input
          type="checkbox"
          className={styles.tick}
          aria-label={`Mark ${label} as ${item.purchasedAt ? "not bought" : "bought"}`}
          checked={item.purchasedAt !== null}
          disabled={item.atHome}
          onChange={(event) => onChange({ purchased: event.target.checked })}
        />
      </td>
      <td className={styles.cName}>
        <Name item={item} word={word} />
      </td>
      <td className={styles.cQty}>
        <Quantity item={item} onChange={(quantity) => onChange({ quantity })} />
      </td>
      <td className={styles.cFor}>
        <NeededFor item={item} />
      </td>
      <td className={styles.cKcal}>
        {kcal === null ? <Nothing /> : number(kcal)}
      </td>
      <td className={styles.cEst}>
        <Estimate item={item} />
      </td>
      <td className={styles.cPaid}>
        {item.atHome ? (
          <Nothing />
        ) : (
          <>
            <PriceInput
              label={`Actual price of ${label}`}
              value={paid}
              estimate={estimate}
              onChange={(actualCostCents) => onChange({ actualCostCents })}
            />
            {gap !== 0 && (
              <small
                className={`${styles.dk} ${gap > 0 ? styles.up : styles.down}`}
              >
                {signedMoney(gap)}
              </small>
            )}
          </>
        )}
      </td>
      <td className={styles.cSt}>
        <span className={`${styles.stchip} ${status.row}`}>
          <Icon name={status.icon} />
          {status.label}
        </span>
      </td>
      <td className={styles.cAct}>
        <button
          type="button"
          className={`${ui.iconBtn} ${styles.rowmore}`}
          aria-label={`Actions for ${label}`}
          aria-haspopup="menu"
        >
          <Icon name="more" />
        </button>
      </td>
    </tr>
  );
}

const Nothing = () => <span className={styles.mutedCell}>—</span>;

function Name({ item, word }: { item: ShoppingItem; word: string }) {
  const { label, category, ingredientId, noLongerInPlan } = item;
  const isOwn = ingredientId === null;
  const { signed } = useAmounts();
  const ownChange = ownChangeOf(item);
  const categoryName = categoryInfo(category).name;
  return (
    <div className={styles.nm}>
      {isOwn && category === "others" ? (
        <span className={`${ui.thumb} ${ui.thumbSm}`} data-cat={category}>
          <Icon name="groceries" />
        </span>
      ) : (
        <FoodThumb category={category} size="sm" />
      )}
      <span>
        <b>
          <span>
            <Marked text={label} word={word} />
          </span>
          {isOwn && (
            <span className={`${ui.src} ${styles.srcMan}`}>MANUAL</span>
          )}
          {noLongerInPlan && (
            <span className={`${ui.pill} ${styles.pillOrph}`}>
              No longer in plan
            </span>
          )}
        </b>
        <small>
          {noLongerInPlan
            ? `Kept because you bought it · ${categoryName}`
            : (item.note ??
              (ownChange
                ? `${signed(ownChange)} ${item.unit} on top of the plan`
                : [categoryName, item.food?.secondName]
                    .filter(Boolean)
                    .join(" · ")))}
        </small>
      </span>
    </div>
  );
}

type QuantityProps = {
  item: ShoppingItem;
  onChange: (quantity: number) => void;
};

function Quantity({ item, onChange }: QuantityProps) {
  const text = useAmounts();
  const { label, quantity, unit } = item;
  const pieces = piecesOf(item);
  if (quantity === null) return <Nothing />;
  const step = (way: 1 | -1, name: string, icon: IconName) => {
    const next = nextQuantity(quantity, unit, way);
    return (
      <button
        type="button"
        className={styles.qbtn}
        aria-label={`${name} ${label}`}
        disabled={next === null}
        onClick={() => next && onChange(next)}
      >
        <Icon name={icon} />
      </button>
    );
  };
  return (
    <div className={styles.qty}>
      <div className={styles.qstep}>
        {step(-1, "Less", "minus")}
        <span className={styles.qv}>{text.quantity(quantity, unit)}</span>
        {step(1, "More", "add")}
      </div>
      {pieces && <small>≈ {plural(pieces, "piece")}</small>}
    </div>
  );
}

function NeededFor({ item }: { item: ShoppingItem }) {
  const { ingredientId, noLongerInPlan, category } = item;
  if (ingredientId === null)
    return (
      <span className={styles.forNone}>
        <Icon name="edit" />
        Added by you
      </span>
    );
  if (noLongerInPlan)
    return (
      <span className={`${styles.forNone} ${styles.isOrphan}`}>
        <Icon name="alert" />
        Not planned now
      </span>
    );
  const meals = item.meals ?? [];
  if (!meals.length) return <Nothing />;
  const recipes = [
    ...new Map(
      meals.flatMap(({ recipe }) => (recipe ? [[recipe.id, recipe]] : [])),
    ).values(),
  ];
  const isAlone = meals.some(({ recipe }) => !recipe);
  return (
    <button type="button" className={styles.used} aria-haspopup="dialog">
      <span className={styles.stk} aria-hidden="true">
        {recipes.slice(0, 3).map(({ id, drawing, mealType }) => (
          <span key={id} className={MEAL_COLOUR[mealType]}>
            <DishDrawing drawing={drawing} meal={mealType} />
          </span>
        ))}
        {!recipes.length && (
          <span className={MEAL_COLOUR.lunch}>
            <FoodThumb category={category} size="xs" />
          </span>
        )}
      </span>
      <span className={styles.forW}>for </span>
      {recipes.length
        ? `${plural(recipes.length, "recipe")}${isAlone ? " +1" : ""}`
        : plural(meals.length, "meal")}
    </button>
  );
}

function Estimate({ item }: { item: ShoppingItem }) {
  const { money, quantity } = useAmounts();
  const { estCostCents: cents, atHome, ingredientId } = item;
  if (cents === null)
    return (
      <>
        <span className={`${styles.est} ${styles.isNone}`}>–</span>
        <button
          type="button"
          className={`${styles.linkSm} ${styles.addprice}`}
          aria-label={`Add price for ${item.label}`}
        >
          Add price
        </button>
      </>
    );
  if (atHome)
    return (
      <span className={`${styles.est} ${styles.isHome}`}>
        <s>~{money(cents)}</s>
        <small>at home</small>
      </span>
    );
  const packs = packsOf(item);
  return (
    <>
      <span className={styles.est}>~{money(cents)}</span>
      {packs ? (
        <small
          className={packs.unused > 0.6 ? styles.isWaste : ""}
          title={`${percent(packs.unused, 1)} of what you pay for is left over`}
        >
          {plural(packs.count, "pack")} of{" "}
          {quantity(packs.quantity, packs.unit)}
        </small>
      ) : (
        ingredientId === null && <small>Price for the lot</small>
      )}
    </>
  );
}
