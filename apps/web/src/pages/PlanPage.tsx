// SPEC-003 US-1 to US-3: plan the week. The page fetches and mutates; the grid, the
// picker and the actions menu stay props-only. Every change refetches the week.
import {
  type MealEntry,
  type MealType,
  type Plan,
  type GroceryScope,
  type SuggestedMeal,
  isoWeekOf,
  mealReference,
  plannedKcal,
  weekDays,
  weekLabel,
} from "@nutrigo/shared";
import { useEffect, useState } from "react";
import { Button } from "../design-system/atoms/Button/index.ts";
import { WeekNav } from "../design-system/molecules/WeekNav/index.ts";
import { PageHeader } from "../design-system/molecules/PageHeader/index.ts";
import { FeaturePanel } from "../design-system/organisms/FeaturePanel/index.ts";
import {
  ColumnChart,
  type ChartDay,
} from "../design-system/organisms/ColumnChart/index.ts";
import { GroceryPreview } from "../design-system/organisms/GroceryPreview/index.ts";
import { MealActionsMenu } from "../design-system/organisms/MealActionsMenu/index.ts";
import { MealPlanGrid } from "../design-system/organisms/MealPlanGrid/index.ts";
import { RecipePicker } from "../design-system/organisms/RecipePicker/index.ts";
import { navigate } from "../router.ts";
import { useFoodChoices } from "./use-food-choices.ts";
import { useGroceryPreview } from "./use-grocery-preview.ts";
import styles from "./PlanPage.module.css";

const DAY = 24 * 60 * 60 * 1000;
const SLOT_LABEL: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snack: "Snack",
  dinner: "Dinner",
};
const SAVE_ERROR =
  "Couldn’t save the change. Check the connection and try again.";
const COPY_ERROR = "Couldn’t copy the previous week. It may have no meals.";

// "Tue 29": the weekday and the day of the month.
const label = (date: string) =>
  `${new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(new Date(`${date}T00:00:00Z`))} ${Number(date.slice(8))}`;

// The week `n` weeks away: its Monday plus n × 7 days, read back as an ISO week.
const shift = (isoWeek: string, n: number) =>
  isoWeekOf(
    new Date(Date.parse(`${weekDays(isoWeek)[0]}T00:00:00Z`) + n * 7 * DAY)
      .toISOString()
      .slice(0, 10),
  );

const send = (method: string, url: string, body?: unknown) =>
  fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export function PlanPage({
  isoWeek,
  target = 0,
}: {
  isoWeek?: string;
  target?: number;
}) {
  // Local date, so the highlighted day changes at the owner's midnight.
  const today = new Date().toLocaleDateString("en-CA");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(today);
  const [adding, setAdding] = useState<{
    date: string;
    slot: MealType | null;
  } | null>(null);
  const [query, setQuery] = useState("");
  const recipes = useFoodChoices(adding !== null, query);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState("");
  const drawerRecipes = useFoodChoices(drawerOpen, drawerQuery, false);
  const [entry, setEntry] = useState<MealEntry | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [groceries, showGroceries] = useState(false);
  const [scope, setScope] = useState<GroceryScope>("week");
  const grocery = useGroceryPreview(isoWeek, groceries, scope);
  const [suggested, setSuggested] = useState<SuggestedMeal[]>();
  const [pickedSuggestions, setPickedSuggestions] = useState<string[]>([]);
  const suggestionKey = (meal: SuggestedMeal) => `${meal.date}/${meal.slot}`;

  // /plan has no week yet: replace it, so Back doesn't land on the redirect.
  useEffect(() => {
    if (!isoWeek) navigate(`/plan/${isoWeekOf(today)}`, true);
  }, [isoWeek, today]);

  const days = isoWeek ? weekDays(isoWeek) : [];
  const day = days.includes(selected) ? selected : (days[0] ?? today);
  const entries =
    plan?.days.flatMap((d) => Object.values(d.slots).flat()) ?? [];

  const chart: ChartDay[] = days.map((date) => {
    const slots = plan?.days.find((d) => d.date === date)?.slots;
    const kcal = Math.round(plannedKcal(Object.values(slots ?? {}).flat()));
    return {
      day: label(date).split(" ")[0]!,
      kcal,
      status: kcal ? "planned" : "none",
      slots: Object.keys(SLOT_LABEL).map((slot) =>
        Boolean(slots?.[slot as MealType]?.length),
      ),
    };
  });
  const emptySlots = chart.reduce(
    (sum, item) => sum + (item.slots?.filter((filled) => !filled).length ?? 0),
    0,
  );
  const onTarget = chart.filter(
    ({ kcal }) => target > 0 && Math.abs(kcal - target) <= target * 0.05,
  ).length;

  useEffect(() => {
    if (!isoWeek) return;
    const controller = new AbortController();
    setError(false);
    fetch(`/api/plans/${isoWeek}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setPlan((await res.json()) as Plan);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [isoWeek, attempt]);

  // Runs one change, then refetches the week and closes what it came from.
  async function run(
    request: Promise<Response>,
    failure: string,
    done: () => void,
  ) {
    setSaving(true);
    setProblem(null);
    try {
      if (!(await request).ok) throw new Error();
      setAttempt((n) => n + 1);
      done();
    } catch {
      setProblem(failure);
    } finally {
      setSaving(false);
    }
  }

  const entriesUrl = `/api/plans/${isoWeek}/entries`;
  function addRecipe(id: number, date: string, slot: MealType, servings = 1) {
    if (!isoWeek || saving) return;
    void run(
      send("POST", entriesUrl, { date, slot, recipeId: id, servings }),
      SAVE_ERROR,
      () => undefined,
    );
  }
  const copy = (mode: "replace" | "merge") =>
    run(
      send("POST", `/api/plans/${isoWeek}/copy-from/${shift(isoWeek!, -1)}`, {
        mode,
      }),
      COPY_ERROR,
      () => setAsking(false),
    );
  const closeMenu = () => setMenuOpen(false);
  const saveEntry = (
    entry: MealEntry,
    date: string,
    slot: MealType,
    duplicate: boolean,
  ) =>
    run(
      duplicate
        ? send("POST", entriesUrl, { date, slot, ...mealReference(entry) })
        : send("PATCH", `${entriesUrl}/${entry.id}`, { date, slot }),
      SAVE_ERROR,
      closeMenu,
    );
  async function loadSuggestions() {
    setSaving(true);
    setProblem(null);
    try {
      const res = await fetch(`/api/plans/${isoWeek}/suggestions`);
      if (!res.ok) throw new Error();
      const items = (await res.json()) as SuggestedMeal[];
      setSuggested(items);
      setPickedSuggestions(items.map(suggestionKey));
    } catch {
      setProblem("Couldn’t load suggested meals.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main>
      <PageHeader
        title="Meal plan"
        subtitle={isoWeek ? `Week ${Number(isoWeek.slice(-2))}` : undefined}
      >
        {isoWeek && (
          <WeekNav
            label={weekLabel(isoWeek)}
            isCurrentWeek={isoWeek === isoWeekOf(today)}
            loading={plan === null || plan.isoWeek !== isoWeek}
            onPrevious={() => navigate(`/plan/${shift(isoWeek, -1)}`)}
            onNext={() => navigate(`/plan/${shift(isoWeek, 1)}`)}
            onToday={() => navigate(`/plan/${isoWeekOf(today)}`)}
          />
        )}
        <Button
          variant="ghost"
          onClick={() =>
            entries.length ? (setProblem(null), setAsking(true)) : copy("merge")
          }
        >
          Copy previous week
        </Button>
        <Button
          variant="ghost"
          icon="menu"
          aria-pressed={drawerOpen}
          onClick={() => setDrawerOpen((open) => !open)}
        >
          Recipe drawer
        </Button>
        <Button
          icon="add"
          aria-keyshortcuts="N"
          onClick={() => {
            setQuery("");
            setProblem(null);
            setAdding({ date: day, slot: null });
          }}
        >
          Add meal
        </Button>
      </PageHeader>
      {isoWeek && !error && (
        <FeaturePanel
          label={`Week ${Number(isoWeek.slice(-2))} · ${weekLabel(isoWeek)}`}
          title={
            entries.length && target
              ? `${onTarget} of 7 days on target`
              : "Planning the week"
          }
          media={<ColumnChart days={chart} target={target} ribbon />}
          metrics={[
            {
              label: "Avg / day",
              value: `${Math.round(plannedKcal(entries) / 7)} kcal`,
            },
            { label: "Meals planned", value: entries.length },
            { label: "Daily goal", value: target ? `${target} kcal` : "—" },
            {
              label: "Free slots",
              value: plan?.isoWeek === isoWeek ? emptySlots : "—",
            },
          ]}
          footer={
            <>
              <span>
                {target > 0
                  ? "Days within 5% of the daily goal count as on target."
                  : "Set daily targets to compare your planned meals."}
              </span>
              <div className={styles.panelActions}>
                <Button
                  variant="ghost"
                  loading={saving}
                  disabled={!isoWeek || !plan}
                  onClick={loadSuggestions}
                >
                  Fill gaps
                </Button>
                <Button
                  variant="ghost"
                  disabled={!entries.length}
                  onClick={() => showGroceries(true)}
                >
                  Build grocery list
                </Button>
              </div>
            </>
          }
        />
      )}
      {groceries && (
        <GroceryPreview
          {...grocery}
          scope={scope}
          onScope={setScope}
          saving={saving}
          onCancel={() => showGroceries(false)}
          onApply={() =>
            grocery.preview &&
            void run(
              send("POST", `/api/shopping-lists/${isoWeek}/generate`, {
                mode: grocery.preview.mode,
                scope: grocery.preview.scope,
              }),
              SAVE_ERROR,
              () => navigate(`/groceries/${isoWeek}`),
            )
          }
        />
      )}
      {suggested && (
        <section aria-label="Meal suggestions" className={styles.ask}>
          <h2>Suggested meals</h2>
          {suggested.length ? (
            <>
              {suggested.map((meal) => (
                <label key={suggestionKey(meal)}>
                  <input
                    type="checkbox"
                    checked={pickedSuggestions.includes(suggestionKey(meal))}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked;
                      setPickedSuggestions((previous) =>
                        checked
                          ? [...previous, suggestionKey(meal)]
                          : previous.filter((id) => id !== suggestionKey(meal)),
                      );
                    }}
                  />
                  {label(meal.date)} · {SLOT_LABEL[meal.slot]} · {meal.name} ·{" "}
                  {meal.servings} serving · {Math.round(meal.kcal)} kcal
                </label>
              ))}
              <Button
                loading={saving}
                disabled={!pickedSuggestions.length}
                onClick={() =>
                  void run(
                    send(
                      "POST",
                      `/api/plans/${isoWeek}/suggestions`,
                      suggested.filter((meal) =>
                        pickedSuggestions.includes(suggestionKey(meal)),
                      ),
                    ),
                    "The plan or targets changed. Refresh the suggestions and try again.",
                    () => setSuggested(undefined),
                  )
                }
              >
                Add selected meals
              </Button>
            </>
          ) : (
            <p>
              No suggestions. Set a daily target and add recipes for your open
              slots.
            </p>
          )}
          <Button variant="ghost" onClick={() => setSuggested(undefined)}>
            Close suggestions
          </Button>
        </section>
      )}
      {asking && (
        <div
          role="group"
          aria-label="Copy previous week"
          className={styles.ask}
        >
          <p>This week already has meals. Replace them or add to them?</p>
          <Button loading={saving} onClick={() => copy("replace")}>
            Replace
          </Button>
          <Button
            variant="ghost"
            loading={saving}
            onClick={() => copy("merge")}
          >
            Merge
          </Button>
          <Button variant="ghost" onClick={() => setAsking(false)}>
            Cancel
          </Button>
          {problem && <p role="alert">{problem}</p>}
        </div>
      )}
      {!asking && problem && !adding && !menuOpen && (
        <p role="alert" className={styles.alert}>
          {problem}
        </p>
      )}
      <h2 className={styles.board}>Week board</h2>
      <div className={drawerOpen ? styles.boardWithDrawer : undefined}>
        <MealPlanGrid
          plan={plan ?? { isoWeek: isoWeek ?? "", days: [] }}
          today={today}
          target={target}
          onDropRecipe={
            drawerOpen
              ? (id, date, slot) => {
                  if (drawerRecipes?.some((recipe) => recipe.id === id))
                    addRecipe(id, date, slot);
                }
              : undefined
          }
          selectedDate={day}
          loading={(plan === null || plan.isoWeek !== isoWeek) && !error}
          error={error}
          onSelectDay={setSelected}
          onAdd={(date, slot) => {
            setQuery("");
            setProblem(null);
            setAdding({ date, slot });
          }}
          onOpenEntry={(e) => {
            setProblem(null);
            setEntry(e);
            setMenuOpen(true);
          }}
          onRetry={() => setAttempt((n) => n + 1)}
          onDropEntry={(entry, date, slot, copy) => {
            if (!saving) void saveEntry(entry, date, slot, copy);
          }}
        />
        {drawerOpen && (
          <RecipePicker
            drawer
            open
            heading="Recipe drawer"
            recipes={drawerRecipes ?? []}
            loading={drawerRecipes === null}
            query={drawerQuery}
            onQueryChange={setDrawerQuery}
            chooseSlot
            saving={saving}
            onPick={(recipe, servings, slot) =>
              addRecipe(recipe.id, day, slot ?? recipe.mealType, servings)
            }
            onClose={() => setDrawerOpen(false)}
          />
        )}
      </div>
      <RecipePicker
        open={adding !== null}
        includeFoods
        heading={`Add to ${label(adding?.date ?? day)}${adding?.slot ? ` · ${SLOT_LABEL[adding.slot]}` : ""}`}
        recipes={recipes ?? []}
        loading={recipes === null}
        query={query}
        error={adding ? problem : null}
        saving={saving}
        onQueryChange={setQuery}
        onPick={(r, servings) =>
          run(
            send("POST", entriesUrl, {
              date: adding!.date,
              slot: adding!.slot ?? r.mealType,
              ...(r.ingredient
                ? { ingredientId: r.id, quantity: servings }
                : { recipeId: r.id, servings }),
            }),
            SAVE_ERROR,
            () => setAdding(null),
          )
        }
        onClose={() => setAdding(null)}
      />
      {entry && (
        <MealActionsMenu
          open={menuOpen}
          title={entry.recipeName}
          servings={entry.servings}
          grams={Boolean(entry.ingredientId)}
          date={entry.date}
          slot={entry.slot}
          days={days.map((date) => ({ date, label: label(date) }))}
          error={menuOpen ? problem : null}
          saving={saving}
          onServings={(servings) =>
            run(
              send("PATCH", `${entriesUrl}/${entry.id}`, { servings }),
              SAVE_ERROR,
              closeMenu,
            )
          }
          onMove={(date, slot) => saveEntry(entry, date, slot, false)}
          onDuplicate={(date, slot) => saveEntry(entry, date, slot, true)}
          onRemove={() =>
            run(
              send("DELETE", `${entriesUrl}/${entry.id}`),
              SAVE_ERROR,
              closeMenu,
            )
          }
          onClose={closeMenu}
        />
      )}
    </main>
  );
}
