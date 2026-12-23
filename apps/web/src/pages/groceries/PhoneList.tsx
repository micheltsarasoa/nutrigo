import { type ShoppingItem } from "@nutrigo/shared";
import { useState } from "react";
import { Button } from "../../design-system/atoms/Button/index.ts";
import { MoneyField } from "../../design-system/atoms/MoneyField/index.ts";
import { GroceryList } from "../../design-system/organisms/GroceryList/index.ts";
import { useLocale } from "../../locale.tsx";
import { categoryInfo } from "../shared/categories.ts";
import { keyOf } from "./list.ts";
import type { GroceryActions } from "./use-grocery-actions.ts";
import styles from "./PhoneList.module.css";

type PhoneListProps = {
  items: ShoppingItem[];
  weekLabel: string;
  query: string;
  waitingIds: ReadonlySet<number>;
  actions: GroceryActions;
  onAdd: () => void;
};

/** The list below 1200 px. */
export function PhoneList({
  items,
  weekLabel,
  query,
  waitingIds,
  actions,
  onAdd,
}: PhoneListProps) {
  const locale = useLocale();
  const [openedId, setOpenedId] = useState<string | null>(null);
  const itemOf = (id: string) => items.find((item) => keyOf(item) === id)!;
  const opened = openedId === null ? null : itemOf(openedId);
  return (
    <>
      <GroceryList
        state="ready"
        weekLabel={weekLabel}
        items={items.map((item) => ({
          id: keyOf(item),
          name: item.label,
          category: categoryInfo(item.category).name,
          quantity: item.quantity,
          unit: item.unit,
          kcal: null,
          estCents: item.atHome ? null : item.estCostCents,
          actualCents: item.actualCostCents,
          purchased: item.purchasedAt !== null,
          manual: item.ingredientId === null,
          noLongerInPlan: item.noLongerInPlan === true,
          pendingSync: waitingIds.has(item.id),
          atHome: item.atHome,
        }))}
        query={query}
        locale={locale}
        onToggle={(id) => void actions.tick(itemOf(id))}
        onOpen={setOpenedId}
        onAdd={onAdd}
        onInsights={() =>
          document.getElementById("insights-title")?.scrollIntoView()
        }
      />
      {opened && (
        <div
          role="group"
          aria-label={`Details of ${opened.label}`}
          className={styles.form}
        >
          <MoneyField
            label={`Actual price of ${opened.label}`}
            value={opened.actualCostCents}
            locale={locale}
            onChange={(cents) => void actions.pay(opened, cents)}
          />
          {opened.ingredientId !== null && (
            <Button
              variant="ghost"
              onClick={() => {
                void actions.setHome([opened], !opened.atHome);
                setOpenedId(null);
              }}
            >
              {opened.atHome ? "Put back on list" : "Already at home"}
            </Button>
          )}
          <Button variant="ghost" onClick={() => setOpenedId(null)}>
            Done
          </Button>
        </div>
      )}
    </>
  );
}
