import type { ShoppingItem, ShoppingList } from "@nutrigo/shared";
import type { ReactNode } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { FoodThumb } from "../../shell/FoodThumb.tsx";
import ui from "../../shell/ui.module.css";
import { shortDate, weekday } from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import dialog from "../shared/Dialog.module.css";
import { Dialog } from "../shared/Dialog.tsx";
import { MEAL_COLOUR } from "../shared/meal-colour.ts";
import { plural } from "../shared/plural.ts";
import { builtAt } from "./built-at.ts";
import styles from "./Dialogs.module.css";
import { diffOf } from "./diff.ts";
import { packText } from "./list-text.ts";
import list from "./List.module.css";
import { totalsOf } from "./list.ts";
import { useAmounts } from "./use-amounts.ts";

type Props = {
  list: ShoppingList;
  items: ShoppingItem[];
  /** What the list would hold. Null while it loads. */
  next: ShoppingItem[] | null;
  failed: boolean;
  saving: boolean;
  onApply: () => void;
  onClose: () => void;
};

/** What an update would change, before it does. */
export function RegenerateDialog({
  list: { isStale, generatedAt, changedMeals },
  items,
  next,
  failed,
  saving,
  onApply,
  onClose,
}: Props) {
  const built = builtAt(generatedAt);
  return (
    <Dialog
      className={styles.isRegen}
      icon="repeat"
      title="Regenerate from the plan"
      sub={
        isStale
          ? `Plan changed since ${shortDate(built.date)} ${built.time}`
          : "The list already matches the plan"
      }
      action={{
        label: "Update the list",
        icon: "repeat",
        disabled: !isStale || !next || saving,
      }}
      problem={failed ? "Couldn’t read the plan. Check the connection." : null}
      footStart={
        <span className={styles.edfootHint}>
          Nothing you ticked or paid is lost
        </span>
      }
      onSubmit={onApply}
      onClose={onClose}
    >
      <div
        className={dialog.dlgPad}
        role="group"
        aria-label="Changes"
        tabIndex={0} // it scrolls
      >
        {!isStale ? (
          <p className={styles.delok}>
            <Icon name="check" />
            <span>
              Nothing to update: every quantity on the list comes from the
              current plan.
            </span>
          </p>
        ) : (
          <>
            {changedMeals.length > 0 && (
              <div className={styles.rgPlan}>
                <p className={`${dialog.lbl} ${styles.lbl}`}>
                  What changed in the plan
                </p>
                {changedMeals.map(({ date, slot, before, after }) => (
                  <div
                    key={`${date} ${slot}`}
                    className={`${styles.rgPd} ${MEAL_COLOUR[slot]}`}
                  >
                    <span className={styles.uchip}>
                      <i />
                      {weekday(date)} {MEAL_NAMES[slot].toLowerCase()}
                    </span>
                    <span>
                      {before.length ? (
                        <s>{before.join(", ")}</s>
                      ) : (
                        <em>nothing</em>
                      )}
                    </span>
                    <Icon name="arrow" />
                    <span>
                      {after.length ? (
                        <b>{after.join(", ")}</b>
                      ) : (
                        <em>nothing</em>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {next && <Changes items={items} next={next} />}
          </>
        )}
      </div>
    </Dialog>
  );
}

type ChangesProps = { items: ShoppingItem[]; next: ShoppingItem[] };

function Changes({ items, next }: ChangesProps) {
  const text = useAmounts();
  const { money, quantity, signedMoney } = text;
  const { added, changed, kept, removed } = diffOf(items, next);
  const before = totalsOf(items);
  const after = totalsOf(next);
  const own = next.filter((item) => item.ingredientId === null).length;
  const upOrDown = (n: number) =>
    `${list.dk} ${n > 0 ? list.up : n < 0 ? list.down : ""}`;
  return (
    <>
      <div className={styles.rgSum}>
        <span className={`${styles.rgs} ${styles.rgsAdd}`}>
          <b>{added.length}</b> added
        </span>
        <span className={`${styles.rgs} ${styles.rgsChg}`}>
          <b>{changed.length}</b> quantities change
        </span>
        <span className={`${styles.rgs} ${styles.rgsOrph}`}>
          <b>{kept.length}</b> kept, no longer in plan
        </span>
        <span className={`${styles.rgs} ${styles.rgsRm}`}>
          <b>{removed.length}</b> removed
        </span>
      </div>
      <Section title="Added" items={added}>
        {(item) => (
          <>
            <b>{item.label}</b>
            <span>
              {[quantity(item.quantity!, item.unit), packText(item, text)]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <em className={upOrDown(1)}>
              {item.estCostCents === null
                ? "no price"
                : `+~${money(item.estCostCents)}`}
            </em>
          </>
        )}
      </Section>
      <Section title="Kept, flagged “no longer in plan”" items={kept}>
        {(item) => (
          <>
            <b>{item.label}</b>
            <span>
              You bought it
              {item.purchasedAt &&
                ` on ${shortDate(builtAt(item.purchasedAt).date)}`}
              {item.actualCostCents !== null &&
                ` · paid ${money(item.actualCostCents)}`}
            </span>
            <span className={`${ui.pill} ${list.pillOrph}`}>
              No longer in plan
            </span>
          </>
        )}
      </Section>
      <Section title="Removed (not ticked)" items={removed}>
        {(item) => (
          <>
            <b>
              <s>{item.label}</s>
            </b>
            <span>{quantity(item.quantity!, item.unit)}</span>
            <em className={upOrDown(-1)}>
              {item.estCostCents === null
                ? "no price"
                : `−~${money(item.estCostCents)}`}
            </em>
          </>
        )}
      </Section>
      {changed.length > 0 && (
        <section className={styles.rgSec}>
          <h3>Quantities</h3>
          <div className={styles.rpv}>
            <div className={`${styles.rpvR} ${styles.h}`}>
              <span>Item</span>
              <span>Before</span>
              <span>After</span>
              <span>Cost</span>
            </div>
            {changed.map(({ item, from, to, cost }) => (
              <div key={item.id} className={styles.rpvR}>
                <span>
                  <FoodThumb category={item.category} size="xs" />
                  {item.label}
                </span>
                <span>
                  <s>{quantity(from, item.unit)}</s>
                </span>
                <span>
                  <b>{quantity(to, item.unit)}</b>{" "}
                  <small className={upOrDown(to - from)}>
                    {to > from ? "+" : "−"}
                    {quantity(Math.abs(to - from), item.unit)}
                  </small>
                </span>
                <span className={upOrDown(cost)}>
                  {cost ? signedMoney(cost) : "same packs"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      <p className={styles.delok}>
        <Icon name="check" />
        <span>
          <b>
            {plural(after.bought, "tick")}, {plural(after.priced, "price")}{" "}
            paid, {plural(own, "manual item")}
          </b>{" "}
          and {plural(before.atHome, "at-home mark")} stay as they are. Estimate
          ~{money(before.estimate)} → <b>~{money(after.estimate)}</b> (
          {signedMoney(after.estimate - before.estimate)}).
        </span>
      </p>
    </>
  );
}

type SectionProps = {
  title: string;
  items: ShoppingItem[];
  /** What a row says after the picture. */
  children: (item: ShoppingItem) => ReactNode;
};

const Section = ({ title, items, children }: SectionProps) =>
  items.length > 0 && (
    <section className={styles.rgSec}>
      <h3>{title}</h3>
      {items.map((item) => (
        <div key={`${item.label} ${item.unit}`} className={styles.rgRow}>
          <FoodThumb category={item.category} size="xs" />
          {children(item)}
        </div>
      ))}
    </section>
  );
