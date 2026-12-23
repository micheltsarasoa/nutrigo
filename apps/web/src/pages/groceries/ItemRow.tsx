import type { ShoppingItem } from "@nutrigo/shared";
import type { CSSProperties } from "react";
import { Icon, type IconName } from "../../design-system/atoms/Icon/index.ts";
import ui from "../../shell/ui.module.css";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { percent } from "../shared/day.ts";
import { Marked } from "../shared/Marked.tsx";
import { Arrow, MealsPop, UsesSummary } from "../shared/MealsPop.tsx";
import { MenuButton } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import { categoryInfo } from "../shared/categories.ts";
import { useText } from "../fridge/use-text.ts";
import type { HomeFood } from "./home.ts";
import styles from "./List.module.css";
import { packText } from "./list-text.ts";
import {
  kcalOf,
  keyOf,
  nextQuantity,
  ownChangeOf,
  packsOf,
  piecesOf,
  statusOf,
} from "./list.ts";
import { STATUS } from "./status.ts";
import { PriceInput } from "./PriceInput.tsx";
import { type RowHandlers, rowMenu } from "./row-menu.ts";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  item: ShoppingItem;
  /** Null when the rows can't be selected. */
  isSelected: boolean | null;
  onSelect: () => void;
  /** Waits for its price: the cursor is in the field. */
  isPaying: boolean;
  onPaid: () => void;
  /** A change waits on the device. */
  isWaiting: boolean;
  /** Was just added or changed. */
  isNew: boolean;
  /** Was added by the last update from the plan. */
  isAdded: boolean;
  /** The Tab key stops on this row. */
  isCurrent: boolean;
  /** Its place in the list: the rows appear one after the other. */
  position: number;
  /** The searched word, in green in the name. */
  word: string;
  handlers: RowHandlers;
};

export function ItemRow({
  item,
  isSelected,
  onSelect,
  isPaying,
  onPaid,
  isWaiting,
  isNew,
  isAdded,
  isCurrent,
  position,
  word,
  handlers,
}: Props) {
  const amounts = useAmounts();
  const { number, signedMoney } = amounts;
  const { actions, onTick, onPrice } = handlers;
  const { label, estCostCents: estimate, actualCostCents: paid } = item;
  const kcal = kcalOf(item);
  const status = STATUS[statusOf(item)];
  const gap = paid !== null && estimate !== null ? paid - estimate : 0;
  return (
    <tr
      id={`item-${keyOf(item)}`}
      tabIndex={isCurrent ? 0 : -1}
      className={[
        styles.grow,
        status.row,
        isSelected && styles.isSel,
        isPaying && styles.isPaying,
        isNew && styles.isNew,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ "--i": position } as CSSProperties}
    >
      {isSelected !== null && (
        <td className={styles.cSel}>
          <input
            type="checkbox"
            className={styles.cbx}
            aria-label={`Select ${label}`}
            checked={isSelected}
            onChange={onSelect}
          />
        </td>
      )}
      <td className={styles.cTick}>
        <input
          type="checkbox"
          className={styles.tick}
          aria-label={`Mark ${label} as ${item.purchasedAt ? "not bought" : "bought"}`}
          checked={item.purchasedAt !== null}
          disabled={item.atHome}
          onChange={() => onTick(item)}
        />
      </td>
      <td className={styles.cName}>
        <Name
          item={item}
          word={word}
          isAdded={isAdded}
          home={handlers.homeOf(item)}
        />
      </td>
      <td className={styles.cQty}>
        <Quantity item={item} onStep={(way) => void actions.step(item, way)} />
      </td>
      <td className={styles.cFor}>
        <NeededFor item={item} />
      </td>
      <td className={styles.cKcal}>
        {kcal === null ? <Nothing /> : number(kcal)}
      </td>
      <td className={styles.cEst}>
        <Estimate item={item} onPrice={() => onPrice(item)} />
      </td>
      <td className={styles.cPaid}>
        {item.atHome ? (
          <Nothing />
        ) : (
          <>
            <PriceInput
              label={`Actual price of ${label}`}
              id={`paid-${keyOf(item)}`}
              value={paid}
              estimate={estimate}
              onChange={(cents) => void actions.pay(item, cents)}
              onLeave={onPaid}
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
        {isWaiting && (
          <span
            className={styles.syncdot}
            title="Saved on this device, waiting to sync"
          >
            <Icon name="cloud" />
            <span className={ui.srOnly}>Waiting to sync</span>
          </span>
        )}
      </td>
      <td className={styles.cAct}>
        <MenuButton
          className={`${ui.iconBtn} ${styles.rowmore}`}
          label={`Actions for ${label}`}
          title={label}
          items={rowMenu(item, handlers, amounts)}
        >
          <Icon name="more" />
        </MenuButton>
      </td>
    </tr>
  );
}

const Nothing = () => <span className={styles.mutedCell}>—</span>;

type NameProps = {
  item: ShoppingItem;
  word: string;
  isAdded: boolean;
  home: HomeFood | null;
};

function Name({ item, word, isAdded, home }: NameProps) {
  const { label, category, ingredientId, noLongerInPlan } = item;
  const isOwn = ingredientId === null;
  const { signed } = useAmounts();
  const { amount } = useText();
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
          {isAdded && (
            <span className={`${ui.pill} ${styles.pillNew}`}>New</span>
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
            : home
              ? `${amount(home.food, home.inStock)} ${home.isInFull ? "at home · buying the full amount" : "in stock · subtracted"}`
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
  onStep: (way: 1 | -1) => void;
};

function Quantity({ item, onStep }: QuantityProps) {
  const text = useAmounts();
  const { label, quantity, unit } = item;
  const pieces = piecesOf(item);
  if (quantity === null) return <Nothing />;
  const step = (way: 1 | -1, name: string, icon: IconName) => (
    <button
      type="button"
      className={styles.qbtn}
      aria-label={`${name} ${label}`}
      disabled={nextQuantity(quantity, unit, way) === null}
      onClick={() => onStep(way)}
    >
      <Icon name={icon} />
    </button>
  );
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
  const text = useAmounts();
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
  const { label, quantity, unit, planQuantity, estCostCents, meals } = item;
  if (!meals?.length) return <Nothing />;
  const own = ownChangeOf(item);
  return (
    <MealsPop
      id={keyOf(item)}
      className={styles.used}
      food={{ label, category }}
      summary={`${text.quantity(quantity!, unit)} for ${plural(meals.length, "planned meal")}`}
      uses={meals.map((meal) => ({
        ...meal,
        servings:
          meal.recipe &&
          `${text.number(meal.servings)} of ${plural(meal.recipe.servings, "serving")}`,
        amount: text.quantity(meal.quantity, meal.unit),
      }))}
      foot={
        <>
          <span>Σ merged</span>
          <b>{text.quantity(planQuantity ?? quantity!, unit)}</b>
          {own !== 0 && (
            <span>
              {text.signed(own)} {unit} yours
            </span>
          )}
          <Arrow />
          <b>{packText(item, text) ?? "No price per pack"}</b>
          {estCostCents !== null && <b>~{text.money(estCostCents)}</b>}
        </>
      }
    >
      <UsesSummary uses={meals} category={category} className={styles.stk}>
        <span className={styles.forW}>for </span>
      </UsesSummary>
    </MealsPop>
  );
}

type EstimateProps = { item: ShoppingItem; onPrice: () => void };

function Estimate({ item, onPrice }: EstimateProps) {
  const { money, quantity } = useAmounts();
  const { estCostCents: cents, atHome, ingredientId } = item;
  if (cents === null)
    return (
      <>
        <span className={`${styles.est} ${styles.isNone}`}>–</span>
        <button
          type="button"
          className={`${ui.linkSm} ${styles.addprice}`}
          aria-label={`Add price for ${item.label}`}
          onClick={onPrice}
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
