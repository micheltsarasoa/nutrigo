import type { Ingredient, ShoppingItem } from "@nutrigo/shared";
import { useState } from "react";
import { parseMoney } from "../../design-system/atoms/MoneyField/parse-money.ts";
import dialog from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import { plural } from "../shared/plural.ts";
import styles from "./Dialogs.module.css";
import { parseNumber, TextField } from "./Fields.tsx";
import { packsOf } from "./list.ts";
import { useAmounts } from "./use-amounts.ts";
import type { PackPrice } from "./use-grocery-actions.ts";

type Props = {
  item: ShoppingItem;
  /** Its ingredient. Null for an item of your own: the price is for the lot. */
  food: Ingredient | null;
  /** Gives false when it couldn't be saved. */
  onSavePack: (price: PackPrice) => Promise<boolean>;
  onSaveOwn: (cents: number) => void;
  onClose: () => void;
};

/** The price of a pack, or of an item of your own. */
export function PriceDialog({
  item,
  food,
  onSavePack,
  onSaveOwn,
  onClose,
}: Props) {
  const { amount, money, quantity } = useAmounts();
  const known = food ? food.priceCents : item.estCostCents;
  const [priceText, setPriceText] = useState(
    known == null ? "" : amount(known),
  );
  const [packText, setPackText] = useState(
    String(food?.pricePackQty ?? "").replace(".", ","),
  );
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState(false);
  const cents = parseMoney(priceText);
  const pack = parseNumber(packText);
  const unit = food?.pricePackUnit ?? food?.defaultUnit;
  const priceOk = cents !== null && cents > 0; // NaN isn't either
  const packOk = !food || (pack > 0 && pack < 100_000);

  async function save() {
    setTried(true);
    if (!priceOk || !packOk) return;
    if (!food) return onSaveOwn(cents);
    const saved = await onSavePack({ priceCents: cents, pricePackQty: pack });
    setFailed(!saved);
    if (saved) onClose();
  }
  const packs =
    food && priceOk && packOk && item.food && unit
      ? packsOf({
          ...item,
          food: {
            ...item.food,
            priceCents: cents,
            pricePackQty: pack,
            pricePackUnit: unit,
          },
        })
      : null;
  return (
    <Dialog
      className={dialog.isSm}
      icon="euro"
      title={`Price of ${item.label}`}
      sub={
        food
          ? "Per pack, as on the shelf · every estimate uses it"
          : `For ${quantity(item.quantity ?? 1, item.unit)} · counts in the estimate`
      }
      action={{ label: "Save price", icon: "check", disabled: false }}
      problem={
        failed
          ? "Couldn’t save the price. Check the connection and try again."
          : null
      }
      onSubmit={() => void save()}
      onClose={onClose}
    >
      <div className={dialog.dlgPad}>
        <div className={styles.frow2}>
          <TextField
            label={food ? "Price of a pack" : "Price"}
            unit="€"
            inputMode="decimal"
            placeholder="1,39"
            value={priceText}
            problem={tried && !priceOk ? "Enter a price like 1,39." : ""}
            onChange={(event) => setPriceText(event.target.value)}
          />
          {food && (
            <TextField
              label="Pack size"
              unit={unit === "piece" ? "pcs" : unit}
              inputMode="decimal"
              placeholder="500"
              value={packText}
              problem={tried && !packOk ? "Enter the pack size, like 500." : ""}
              onChange={(event) => setPackText(event.target.value)}
            />
          )}
        </div>
        <p className={styles.pricecalc}>
          {!food && priceOk && (
            <>
              The estimate will include <b>{money(cents)}</b> for this item.
            </>
          )}
          {packs && priceOk && (
            <>
              This list needs {quantity(item.quantity!, item.unit)}:{" "}
              <b>{plural(packs.count, "pack")}</b>, ~
              <b>{money(packs.count * cents)}</b>
              {unit === "g" &&
                ` · ${money(Math.round((cents / pack) * 100))} per 100 g`}
              .
            </>
          )}
        </p>
      </div>
    </Dialog>
  );
}
