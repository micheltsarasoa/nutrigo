import {
  GroceryPreview,
  type GroceryScope,
  isoWeekOf,
  type MealEntry,
  mealReference,
  type MealType,
  Plan,
  RecipeSummary,
  SuggestedMeal,
  type Targets,
  weekDays,
} from "@nutrigo/shared";
import { useEffect, useState } from "react";
import { Button } from "../../design-system/atoms/Button/index.ts";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { GroceryPreview as GroceryCard } from "../../design-system/organisms/GroceryPreview/index.ts";
import { MealActionsMenu } from "../../design-system/organisms/MealActionsMenu/index.ts";
import { RecipePicker } from "../../design-system/organisms/RecipePicker/index.ts";
import { navigate } from "../../router.ts";
import ui from "../../shell/ui.module.css";
import {
  addDays,
  relativeWeek,
  shortDate,
  weekRange,
} from "../shared/dates.ts";
import { MEAL_NAMES } from "../shared/day.ts";
import {
  DateNav,
  SearchButton,
  TodayButton,
  TopBar,
} from "../shared/TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { useFoodChoices } from "../use-food-choices.ts";
import { useGroceryPreview } from "../use-grocery-preview.ts";
import { Board } from "./Board.tsx";
import boardStyles from "./Board.module.css";
import { Hero } from "./Hero.tsx";
import styles from "./PlanPage.module.css";
import { RecipeDrawer } from "./RecipeDrawer.tsx";
import drawerStyles from "./RecipeDrawer.module.css";
import { weekOf } from "./week.ts";

const Recipes = RecipeSummary.array();
const Suggestions = SuggestedMeal.array();
const SAVE_ERROR =
  "Couldn’t save the change. Check the connection and try again.";
const COPY_ERROR = "Couldn’t copy the previous week. It may have no meals.";

const send = (method: string, url: string, body?: unknown) =>
  fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

type Props = {
  /** "2026-W43" */
  isoWeek: string;
  /** Null when no goal is saved, undefined while loading. */
  targets?: Targets | null;
};

/** The meals of one week. */
export function PlanPage({ isoWeek, targets }: Props) {
  // Local date, so the highlighted day changes at the owner's midnight.
  const today = new Date().toLocaleDateString("en-CA");
  const thisWeek = isoWeekOf(today);
  const days = weekDays(isoWeek);
  const monday = days[0]!;
  const goToWeek = (date: string) => navigate(`/plan/${isoWeekOf(date)}`);
  const weekNumber = Number(isoWeek.slice(-2));

  const planned = useApi(`/api/plans/${isoWeek}`, Plan);
  const { data: plan, failed } = planned;
  const suggestions = useApi(`/api/plans/${isoWeek}/suggestions`, Suggestions);
  const gaps = suggestions.data ?? (suggestions.failed ? [] : null);
  // The API answers 404 for a week without a meal.
  const estimate = useApi(
    `/api/shopping-lists/${isoWeek}/preview?scope=week`,
    GroceryPreview,
  );
  function reload() {
    planned.reload();
    suggestions.reload();
    estimate.reload();
  }
  const { data: recipes } = useApi("/api/recipes", Recipes);

  // Open at start when the board still has room above it.
  const [drawerOpen, setDrawerOpen] = useState(
    innerWidth >= 900 && innerHeight >= 940,
  );
  const [placing, setPlacing] = useState<RecipeSummary | null>(null);

  const [adding, setAdding] = useState<{
    date: string;
    slot: MealType | null;
  } | null>(null);
  const [query, setQuery] = useState("");
  const choices = useFoodChoices(adding !== null, query);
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
      reload();
      done();
    } catch {
      setProblem(failure);
    } finally {
      setSaving(false);
    }
  }

  const entriesUrl = `/api/plans/${isoWeek}/entries`;
  function addRecipe(id: number, date: string, slot: MealType, servings = 1) {
    if (saving) return;
    void run(
      send("POST", entriesUrl, { date, slot, recipeId: id, servings }),
      SAVE_ERROR,
      () => undefined,
    );
  }
  const copy = (mode: "replace" | "merge") =>
    run(
      send(
        "POST",
        `/api/plans/${isoWeek}/copy-from/${isoWeekOf(addDays(monday, -7))}`,
        {
          mode,
        },
      ),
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
  function openPicker(date: string, slot: MealType | null, search = "") {
    setQuery(search);
    setProblem(null);
    setAdding({ date, slot });
  }

  const topBar = (
    <TopBar>
      <DateNav
        unit="week"
        title={`Week ${weekNumber}`}
        detail={weekRange(days)}
        onPrevious={() => goToWeek(addDays(monday, -7))}
        onNext={() => goToWeek(addDays(monday, 7))}
      />
      <TodayButton
        disabled={isoWeek === thisWeek}
        onClick={() => goToWeek(today)}
      >
        <i className={styles.todayDot} />
        {isoWeek === thisWeek ? "This week" : "Back to this week"}
      </TodayButton>
      <div className={styles.tbActs}>
        <SearchButton label="Search recipes and commands" />
        <button
          type="button"
          className={`${ui.btn} ${ui.btnGhost}`}
          aria-pressed={drawerOpen}
          aria-keyshortcuts="R"
          onClick={() => setDrawerOpen(!drawerOpen)}
        >
          <Icon name="recipes" />
          <span aria-hidden="true">Recipes</span>
          <span className={ui.srOnly}>Recipes</span>
          <kbd className={ui.kbd} aria-hidden="true">
            R
          </kbd>
        </button>
        <button
          type="button"
          className={`${ui.btn} ${ui.btnPrimary}`}
          aria-keyshortcuts="N"
          onClick={() =>
            openPicker(isoWeek === thisWeek ? today : monday, null)
          }
        >
          <Icon name="add" />
          <span aria-hidden="true">Add meal</span>
          <span className={ui.srOnly}>Add meal</span>
          <kbd className={ui.kbd} aria-hidden="true">
            N
          </kbd>
        </button>
      </div>
    </TopBar>
  );

  if (!plan)
    return (
      <main className={ui.page}>
        {topBar}
        {failed ? (
          <div role="alert">
            <p>Couldn’t load the meal plan. Check the connection.</p>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSoft}`}
              onClick={reload}
            >
              Try again
            </button>
          </div>
        ) : (
          <p role="status">Loading the meal plan…</p>
        )}
      </main>
    );

  const week = weekOf(plan);
  const entries = week.flatMap((day) => day.entries);

  return (
    <main
      className={ui.page}
      onKeyDown={(event) => event.key === "Escape" && setPlacing(null)}
    >
      {topBar}
      <div
        className={`${styles.content} ${drawerOpen ? styles.isDockOpen : ""}`}
      >
        {targets && (
          <Hero
            week={week}
            today={today}
            weekNumber={weekNumber}
            when={relativeWeek(monday, weekDays(thisWeek)[0]!)}
            targets={targets}
            gaps={gaps}
            groceries={estimate.data}
            saving={saving}
            onDay={(date) =>
              document
                .getElementById(`day-${date}`)
                ?.scrollIntoView({ block: "start", inline: "center" })
            }
            onFillGaps={() => {
              setSuggested(gaps!);
              setPickedSuggestions(gaps!.map(suggestionKey));
            }}
            onBuildList={() => showGroceries(true)}
          />
        )}
        {targets === null && <a href="/targets">Set targets</a>}
        {groceries && (
          <GroceryCard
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
                            : previous.filter(
                                (id) => id !== suggestionKey(meal),
                              ),
                        );
                      }}
                    />
                    {shortDate(meal.date)} · {MEAL_NAMES[meal.slot]} ·{" "}
                    {meal.name} · {meal.servings} serving ·{" "}
                    {Math.round(meal.kcal)} kcal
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
        <section className={boardStyles.planner} aria-labelledby="board-title">
          <div className={ui.sectionHead}>
            <div>
              <h2 className={ui.sectionTitle} id="board-title">
                Week board
              </h2>
              <p className={ui.sectionSub}>
                Drag recipes from the drawer. Hold Alt while dragging a card to
                copy it.
              </p>
            </div>
            <div className={boardStyles.bhActs}>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
                disabled={saving}
                onClick={() =>
                  entries.length
                    ? (setProblem(null), setAsking(true))
                    : copy("merge")
                }
              >
                <Icon name="copy" />
                Copy week
              </button>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
              >
                <Icon name="trash" />
                Clear week
              </button>
            </div>
          </div>
          <div className={boardStyles.blegend} aria-hidden="true">
            <span>
              <i />
              On target
            </span>
            <span>
              <i className={boardStyles.u} />
              Room left
            </span>
            <span>
              <i className={boardStyles.o} />
              Over goal ▲
            </span>
            <span>
              <i className={boardStyles.e} />
              Eaten
            </span>
            <span>
              <i className={boardStyles.g} />
              Suggestion
            </span>
          </div>
          <Board
            week={week}
            weekName={`W${weekNumber}`}
            today={today}
            goal={targets?.kcal}
            placing={placing?.name}
            onAdd={(date, slot) => {
              if (placing && slot) {
                addRecipe(placing.id, date, slot);
                setPlacing(null);
              } else openPicker(date, slot);
            }}
            onOpen={(opened) => {
              setProblem(null);
              setEntry(opened);
              setMenuOpen(true);
            }}
            onDropMeal={(id, date, slot, isCopy) => {
              const moved = entries.find((e) => e.id === id);
              if (!moved || saving) return;
              if (isCopy || moved.date !== date || moved.slot !== slot)
                void saveEntry(moved, date, slot, isCopy);
            }}
            onDropRecipe={addRecipe}
          />
        </section>
      </div>
      <RecipeDrawer
        open={drawerOpen}
        recipes={recipes ?? []}
        placing={placing}
        onPlace={setPlacing}
        onAdd={(recipe) =>
          openPicker(isoWeek === thisWeek ? today : monday, null, recipe.name)
        }
        onClose={() => setDrawerOpen(false)}
      />
      {placing && (
        <div className={drawerStyles.placebar} role="status">
          <Icon name="drop" />
          <span>
            Placing <b>{placing.name}</b>, pick a slot
          </span>
          <kbd className={ui.kbd}>Esc</kbd>
          <button type="button" onClick={() => setPlacing(null)}>
            Cancel
          </button>
        </div>
      )}
      <RecipePicker
        open={adding !== null}
        includeFoods
        heading={`Add to ${shortDate(adding?.date ?? today)}${adding?.slot ? ` · ${MEAL_NAMES[adding.slot]}` : ""}`}
        recipes={choices ?? []}
        loading={choices === null}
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
          days={days.map((date) => ({ date, label: shortDate(date) }))}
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

/** /plan has no week yet: go to this one, and replace it so Back works. */
export function CurrentPlan() {
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA");
    navigate(`/plan/${isoWeekOf(today)}`, true);
  }, []);
  return null;
}
