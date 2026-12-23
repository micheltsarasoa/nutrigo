import { FoodThumb } from "../../shell/FoodThumb.tsx";
import { useText } from "../fridge/use-text.ts";
import form from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import type { HomeFood } from "./home.ts";
import styles from "./Stock.module.css";

type Props = {
  foods: HomeFood[];
  onInFull: (food: HomeFood, isInFull: boolean) => void;
  onClose: () => void;
};

/** The planned foods at home: each can still be bought in full. */
export function InFullDialog({ foods, onInFull, onClose }: Props) {
  const { amount } = useText();
  return (
    <Dialog
      className={styles.isChoice}
      icon="fridge"
      title="Planned foods you already have"
      sub="They are subtracted from the list. Choose the ones to buy in full anyway."
      action={{ label: "Done", disabled: false }}
      cancel={null}
      onSubmit={onClose}
      onClose={onClose}
    >
      <div className={form.dlgPad}>
        {foods.length ? (
          <div>
            {foods.map((one) => (
              <div key={one.food.id} className={styles.buyrow}>
                <FoodThumb category={one.food.category} size="sm" />
                <span>
                  <b>{one.food.name}</b>
                  <small>
                    {amount(one.food, one.needed)} needed ·{" "}
                    {amount(one.food, one.inStock)} at home
                  </small>
                </span>
                <label className={styles.stockSw}>
                  <input
                    type="checkbox"
                    aria-label={`Buy the full amount of ${one.food.name}`}
                    checked={one.isInFull}
                    onChange={(event) => onInFull(one, event.target.checked)}
                  />
                  Buy in full
                </label>
              </div>
            ))}
          </div>
        ) : (
          <p>None of the planned foods are in your fridge.</p>
        )}
      </div>
    </Dialog>
  );
}
