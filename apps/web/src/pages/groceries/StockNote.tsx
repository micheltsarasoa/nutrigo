import type { ShoppingList } from "@nutrigo/shared";
import ui from "../../shell/ui.module.css";
import { plural } from "../shared/plural.ts";
import type { Home } from "./home.ts";
import styles from "./Stock.module.css";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  stock: NonNullable<ShoppingList["stock"]>;
  /** Null while it is read, or without the network. */
  home: Home | null;
  /** What is in the basket. */
  bought: number;
  onSubtract: (subtracts: boolean) => void;
  onChoose: () => void;
  onFridge: () => void;
  onFinish: () => void;
};

/** What the Fridge changes in the list, above it. */
export function StockNote({
  stock: { subtracts, lastShop },
  home,
  bought,
  onSubtract,
  onChoose,
  onFridge,
  onFinish,
}: Props) {
  const { money } = useAmounts();
  const parts = [
    home &&
      (subtracts
        ? `${home.toBuy} foods to buy · ${money(home.savedCents)} saved`
        : `Full amounts · ${home.foods.length} of these foods are already at home`),
    lastShop &&
      `Last shop: ${plural(lastShop.items, "item")} (~${money(lastShop.cents)})`,
  ];
  return (
    <div className={styles.stockNote}>
      <label className={styles.stockSw}>
        <input
          type="checkbox"
          checked={subtracts}
          onChange={(event) => onSubtract(event.target.checked)}
        />
        <b>Subtract what I have</b>
      </label>
      <span>{parts.filter(Boolean).join(" · ")}</span>
      {subtracts && !!home?.foods.length && (
        <button type="button" className={ui.linkSm} onClick={onChoose}>
          Choose per food
        </button>
      )}
      <button type="button" className={ui.linkSm} onClick={onFridge}>
        View fridge
      </button>
      {bought > 0 && (
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary} ${ui.btnSm}`}
          onClick={onFinish}
        >
          Finish shop ({bought})
        </button>
      )}
    </div>
  );
}
