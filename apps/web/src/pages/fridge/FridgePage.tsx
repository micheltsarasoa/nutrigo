import {
  coverage,
  FridgeWeek,
  type GroceryScope,
  inStock,
  isoWeekOf,
  type StockItem,
  weekDays,
} from "@nutrigo/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { navigate } from "../../router.ts";
import ui from "../../shell/ui.module.css";
import { weekNumberOf, weekRange } from "../shared/dates.ts";
import form from "../shared/Dialog.module.css";
import { plural } from "../shared/plural.ts";
import { Toasts } from "../shared/Toasts.tsx";
import bar from "../shared/TopBar.module.css";
import {
  BarButton,
  PageTitle,
  SearchField,
  TopBar,
  WeekSwitch,
} from "../shared/TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { useToasts } from "../shared/use-toasts.ts";
import { saveStock } from "./api.ts";
import {
  type CheckedMeal,
  daysUntil,
  type Filter,
  groupMeals,
  PLACES,
  type Row,
  rowsOf,
  SOON,
  soonest,
  type Sort,
  SORTS,
  type Status,
  type View,
} from "./fridge.ts";
import styles from "./FridgePage.module.css";
import { Hero } from "./Hero.tsx";
import { BudgetDialog, MealDialog } from "./InfoDialogs.tsx";
import { Inventory } from "./Inventory.tsx";
import { Meals } from "./Meals.tsx";
import { PickerDialog } from "./PickerDialog.tsx";
import { StockDialog } from "./StockDialog.tsx";
import { useText } from "./use-text.ts";

const NOTHING: FridgeWeek = { foods: [], stock: [], meals: [] };
const FAILED = "Couldn’t save. Check the connection and try again.";

type Open =
  | { name: "picker" | "budget" }
  | { name: "stock"; id: number; isAdding: boolean }
  | { name: "meal"; id: number };

/** What is at home, compared with the week's meals. */
export function FridgePage({ isoWeek }: { isoWeek?: string }) {
  const today = new Date().toLocaleDateString("en-CA");
  const thisWeek = isoWeekOf(today);
  const week = isoWeek ?? thisWeek;
  const isThisWeek = week === thisWeek;
  const days = weekDays(week);
  const fridge = useApi(`/api/fridge/${week}`, FridgeWeek);
  // The phone and the computer change the same stock: read it when the page comes back to the front.
  const reload = useRef(fridge.reload);
  reload.current = fridge.reload;
  useEffect(() => {
    const onShow = () => {
      if (!document.hidden && navigator.onLine) reload.current();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);
  const { foods, stock, meals: planned } = fridge.data ?? NOTHING;
  const byId = useMemo(
    () => new Map(foods.map((food) => [food.id, food])),
    [foods],
  );

  const [wanted, setScope] = useState<GroceryScope>("week");
  const scope = isThisWeek ? wanted : "week";
  const result = coverage(
    planned.filter(
      ({ isEaten, date }) => scope === "week" || (!isEaten && date >= today),
    ),
    stock,
    foods,
  );
  const rows = rowsOf(foods, stock, result);
  const stocked = rows.filter((row) => row.inStock);
  const soon = stocked.filter((row) => {
    const date = soonest(row);
    return date && daysUntil(date, today) <= SOON;
  }).length;

  const [view, setView] = useState<View>("stock");
  const [filter, setFilter] = useState<Filter>("All");
  const [sort, setSort] = useState<Sort>("Use first");
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const inventory = useRef<HTMLElement>(null);
  const meals = useRef<HTMLElement>(null);
  function show(next: View, status: Status | "All" = "All") {
    setView(next);
    setFilter(status);
    if (!SORTS[next].includes(sort)) setSort(SORTS[next][0]!);
  }
  function reset() {
    setQuery("");
    setFilter("All");
  }

  /** "?add=12" comes from Ingredients. The window opens once the page has its data. */
  const [open, setOpen] = useState<Open | null>(() => {
    const id = Number(new URLSearchParams(location.search).get("add"));
    return id ? { name: "stock", id, isAdding: true } : null;
  });
  useEffect(() => {
    if (location.search) history.replaceState(null, "", location.pathname);
  }, []);
  function close() {
    setOpen(null);
    setFailure(null);
  }
  const { toasts, say, closeToast } = useToasts();
  const { amount } = useText();
  const openStock = ({ food, inStock }: Row, isAdding = !inStock) =>
    setOpen({ name: "stock", id: food.id, isAdding });
  const openFood = (id: number) =>
    openStock(rows.find(({ food }) => food.id === id)!);
  const [isSaving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  async function save({ food, stock: old }: Row, next: StockItem[]) {
    const isAdding = open?.name === "stock" && open.isAdding;
    setSaving(true);
    setFailure(null);
    try {
      await saveStock(food.id, next);
    } catch {
      return setFailure(FAILED);
    } finally {
      setSaving(false);
    }
    fridge.reload();
    if (isAdding) {
      setQuery("");
      show("stock");
    }
    close();
    const grams = inStock(next, food.id);
    const undo = () =>
      saveStock(food.id, old).then(fridge.reload, () => say(FAILED, "alert"));
    say(
      `**${food.name}** · ${grams ? `${amount(food, grams)} in stock` : "removed"}`,
      "check",
      () => void undo(),
    );
  }

  const goTo = (next: string) => navigate(`/fridge/${next}`);
  const viewPlan = () => navigate(`/plan/${week}`);
  const jump = (to: typeof meals) =>
    to.current?.scrollIntoView({ block: "start" });

  const openRow =
    open?.name === "stock" && rows.find(({ food }) => food.id === open.id);
  const openMeal: CheckedMeal | false | undefined =
    open?.name === "meal" &&
    (groupMeals(result.meals).find(({ id }) => id === open.id) ??
      result.meals.find(({ id }) => id === open.id));
  return (
    <>
      <main className={ui.page} data-page="fridge">
        <TopBar className={styles.topbar}>
          <PageTitle title="Fridge">
            {fridge.data &&
              `${plural(stocked.length, "food")}${soon ? ` · ${soon} to use soon` : " in stock"}`}
          </PageTitle>
          <WeekSwitch isoWeek={week} onWeek={goTo}>
            <button
              type="button"
              className={bar.wkbtn}
              title="Back to this week"
              onClick={() => goTo(thisWeek)}
            >
              <b>W{weekNumberOf(week)}</b>{" "}
              <span className={styles.wkRange}>
                {weekRange(days).replace(/ \d{4}$/, "")}
              </span>
            </button>
          </WeekSwitch>
          <SearchField
            ref={search}
            className={styles.lsearch}
            label="Search ingredients"
            placeholder="Search ingredients…"
            query={query}
            onQuery={setQuery}
            onDown={() =>
              inventory.current
                ?.querySelector<HTMLElement>(`.${styles.rowname}`)
                ?.focus()
            }
          />
          <div className={`${bar.tbActs} ${styles.tbActs}`}>
            <BarButton
              icon="add"
              label="Add to stock"
              shortcut="A"
              primary
              disabled={!fridge.data}
              onClick={() => setOpen({ name: "picker" })}
            />
          </div>
        </TopBar>
        <div className={styles.content}>
          {fridge.failed && (
            <div role="alert">
              <p>Couldn’t load your fridge. Check the connection.</p>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnSoft}`}
                onClick={fridge.reload}
              >
                Try again
              </button>
            </div>
          )}
          {!fridge.failed && !fridge.data && (
            <p role="status">Loading your fridge…</p>
          )}
          {fridge.data && (
            <>
              <Hero
                isoWeek={week}
                rows={rows}
                result={result}
                scope={scope}
                isThisWeek={isThisWeek}
                onScope={setScope}
                onStatus={(status) => {
                  setQuery("");
                  show(status === "Covered" ? "stock" : "buy", status);
                }}
                onBudget={() => setOpen({ name: "budget" })}
              />
              <div className={styles.work}>
                <section ref={inventory} aria-labelledby="inventory-title">
                  <div className={styles.invHead}>
                    <h2 id="inventory-title">Inventory</h2>
                    <button
                      type="button"
                      className={`${ui.iconBtn} ${styles.jump}`}
                      aria-label="Jump to meals"
                      onClick={() => jump(meals)}
                    >
                      <Icon name="recipes" />
                    </button>
                    <div
                      className={`${form.seg} ${styles.seg}`}
                      role="group"
                      aria-label="Show"
                    >
                      {(
                        [
                          ["stock", "In stock", stocked.length],
                          [
                            "buy",
                            "To buy",
                            rows.filter(({ need }) => need?.toBuy).length,
                          ],
                        ] as const
                      ).map(([key, name, count]) => (
                        <button
                          key={key}
                          type="button"
                          aria-pressed={view === key}
                          onClick={() => show(key)}
                        >
                          {name} {count}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Inventory
                    rows={rows}
                    view={view}
                    filter={filter}
                    sort={sort}
                    query={query}
                    today={today}
                    hasMeals={planned.length > 0}
                    onFilter={setFilter}
                    onSort={setSort}
                    onReset={reset}
                    onOpen={(row) => openStock(row)}
                    onAdd={() => setOpen({ name: "picker" })}
                    onPlan={viewPlan}
                  />
                </section>
                <section ref={meals} aria-labelledby="meals-title">
                  <div className={styles.invHead}>
                    <h2 id="meals-title">Meal plan</h2>
                    <button
                      type="button"
                      className={`${ui.iconBtn} ${styles.jump}`}
                      aria-label="Jump to inventory"
                      onClick={() => jump(inventory)}
                    >
                      <Icon name="fridge" />
                    </button>
                    <a
                      className={`${ui.linkSm} ${styles.linkSm}`}
                      href={`/plan/${week}`}
                    >
                      View plan <Icon name="arrow" />
                    </a>
                  </div>
                  <Meals
                    key={week}
                    meals={result.meals}
                    foods={byId}
                    scope={scope}
                    onOpen={({ id }) => setOpen({ name: "meal", id })}
                    onPlan={viewPlan}
                  />
                </section>
              </div>
            </>
          )}
        </div>
      </main>
      <Toasts toasts={toasts} onClose={closeToast} />
      {open?.name === "picker" && (
        <PickerDialog
          rows={rows}
          onPick={(row) => openStock(row, true)}
          onClose={close}
        />
      )}
      {openRow && open?.name === "stock" && (
        <StockDialog
          key={openRow.food.id}
          row={openRow}
          isAdding={open.isAdding}
          place={PLACES.find(({ key }) => key === filter)?.key}
          onSave={(next) => void save(openRow, next)}
          isSaving={isSaving}
          failure={failure}
          onMeal={({ id }) => setOpen({ name: "meal", id })}
          onClose={close}
        />
      )}
      {openMeal && (
        <MealDialog
          meal={openMeal}
          isoWeek={week}
          foods={byId}
          isPast={(id) => {
            const date = soonest(rows.find(({ food }) => food.id === id)!);
            return date !== null && date < today;
          }}
          onFood={openFood}
          onClose={close}
        />
      )}
      {open?.name === "budget" && (
        <BudgetDialog
          isoWeek={week}
          days={days}
          scope={scope}
          result={result}
          foods={byId}
          onFood={openFood}
          onClose={close}
        />
      )}
    </>
  );
}
