import {
  GroceryPreview,
  Ingredient,
  isoWeekOf,
  type MealEntry,
  RecipeSummary,
  SuggestedMeal,
  type Targets,
  weekDays,
} from "@nutrigo/shared";
import { useContext, useEffect, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { navigate } from "../../router.ts";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import {
  addDays,
  relativeWeek,
  weekNumberOf,
  weekRange,
} from "../shared/dates.ts";
import { quantityOf } from "../shared/day.ts";
import type { Action } from "../shared/food-commands.tsx";
import { type Food, foodOf, foodsOf } from "../shared/foods.ts";
import { MenuButton } from "../shared/MenuButton.tsx";
import { Toasts } from "../shared/Toasts.tsx";
import {
  DateNav,
  SearchButton,
  TodayButton,
  TopBar,
} from "../shared/TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { ClearWeek, EmptyWeek, Suggestions } from "./Banners.tsx";
import { Board, type Dragged } from "./Board.tsx";
import boardStyles from "./Board.module.css";
import type { Spot } from "./changes.ts";
import { planCommands } from "./commands.tsx";
import { CopyDialog } from "./CopyDialog.tsx";
import { GroceryDialog } from "./GroceryDialog.tsx";
import { Hero } from "./Hero.tsx";
import { type MealDraft, MealDialog } from "./MealDialog.tsx";
import type { MenuContext } from "./menus.ts";
import styles from "./PlanPage.module.css";
import { RecipeDrawer } from "./RecipeDrawer.tsx";
import drawerStyles from "./RecipeDrawer.module.css";
import { useCompact } from "./use-compact.ts";
import { entriesOf, usePlanner } from "./use-planner.ts";
import { usePlans } from "./use-plans.ts";
import { weekOf } from "../shared/week.ts";

const Ingredients = Ingredient.array();
const Recipes = RecipeSummary.array();
const SuggestedMeals = SuggestedMeal.array();

type Props = {
  /** "2026-W43" */
  isoWeek: string;
  /** Null when no goal is saved, undefined while loading. */
  targets?: Targets | null;
};

/** The meals of one week. */
export function PlanPage({ isoWeek, targets = null }: Props) {
  const number = useNumber();
  // Local date, so the highlighted day changes at the owner's midnight.
  const today = new Date().toLocaleDateString("en-CA");
  const thisWeek = isoWeekOf(today);
  const days = weekDays(isoWeek);
  const monday = days[0]!;
  const weekNumber = weekNumberOf(isoWeek);
  const defaultDay = isoWeek === thisWeek ? today : monday;
  /** The week `n` weeks away. */
  const weekAt = (n: number) => isoWeekOf(addDays(monday, 7 * n));
  const goToWeek = (week: string) => navigate(`/plan/${week}`);

  // The weeks around are for copying, and make ‹ and › immediate.
  const nearby = [weekAt(-3), weekAt(-2), weekAt(-1), weekAt(1)];
  const { plans, failed, ...planReader } = usePlans([isoWeek, ...nearby]);
  const plan = plans.get(isoWeek);
  const suggestions = useApi(
    `/api/plans/${isoWeek}/suggestions`,
    SuggestedMeals,
  );
  const gaps = suggestions.data ?? (suggestions.failed ? [] : null);
  // The API answers 404 for a week without a meal.
  const estimate = useApi(
    `/api/shopping-lists/${isoWeek}/preview?scope=week`,
    GroceryPreview,
  );
  function reload() {
    planReader.reload();
    suggestions.reload();
    estimate.reload();
  }
  const { data: ingredients } = useApi("/api/ingredients", Ingredients);
  const { data: recipes } = useApi("/api/recipes", Recipes);
  const { foods } = foodsOf(ingredients ?? [], recipes ?? [], []);
  const recipeFood = (id: number) =>
    foods.find((f) => f.key === `recipe-${id}`);
  const canPlan = (entry: MealEntry) =>
    !entry.recipeId || recipeFood(entry.recipeId) !== undefined;

  const planner = usePlanner({
    isoWeek,
    today,
    plans,
    canPlan,
    onSaved: (shown) => {
      reload();
      if (shown !== isoWeek) goToWeek(shown);
    },
  });
  const { saving, problem } = planner;

  // Open at start when the board still has room above it.
  const [drawerOpen, setDrawerOpen] = useState(
    innerWidth >= 900 && innerHeight >= 940,
  );
  const toggleDrawer = () => setDrawerOpen(!drawerOpen);
  const [compact, toggleCompact] = useCompact();
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [copying, setCopying] = useState<{ from?: string } | null>(null);
  const [building, setBuilding] = useState(false);
  const [placing, setPlacing] = useState<RecipeSummary | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<SuggestedMeal[]>([]);
  const [removing, setRemoving] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);
  // Another week: its board slides in, and what was asked on the last one is dropped.
  const [shown, setShown] = useState<{ isoWeek: string; way: -1 | 0 | 1 }>({
    isoWeek,
    way: 0,
  });
  if (shown.isoWeek !== isoWeek) {
    setShown({ isoWeek, way: isoWeek > shown.isoWeek ? 1 : -1 });
    setSuggested([]);
    setRemoving(null);
    setClearing(false);
  }

  const entries = entriesOf(plan);
  const planned = entries.filter((entry) => !entry.eatenAt).length;
  // A slot filled meanwhile needs no suggestion.
  const ideas = suggested.filter(
    ({ date, slot }) =>
      !entries.some((entry) => entry.date === date && entry.slot === slot),
  );
  const isMeal = (a: SuggestedMeal) => (b: SuggestedMeal) =>
    a.date === b.date && a.slot === b.slot;

  function openDialog(next: MealDraft) {
    planner.clearProblem();
    setDraft(next);
  }
  function openCopy(from?: string) {
    planner.clearProblem();
    setCopying({ from });
  }
  function copyToNextWeek() {
    goToWeek(weekAt(1));
    openCopy(isoWeek);
  }
  function askClear() {
    if (planned) setClearing(true);
    else planner.say("Nothing planned to clear this week", "trash");
  }
  function fill() {
    if (gaps?.length) setSuggested(gaps);
    else planner.say("No empty slots from today on", "spark");
  }

  const actions: Action[] = [
    {
      label: "Add meal",
      detail: "Open the add dialog",
      icon: "add",
      shortcut: "N",
      run: () => openDialog({ date: defaultDay }),
    },
    {
      label: "Copy last week",
      detail: `Week ${weekNumberOf(weekAt(-1))} into Week ${weekNumber}`,
      icon: "copy",
      run: () => openCopy(weekAt(-1)),
    },
    {
      label: "Copy this week to next week",
      detail: `Week ${weekNumber} into Week ${weekNumberOf(weekAt(1))}`,
      icon: "next",
      run: copyToNextWeek,
    },
    {
      label: "Fill gaps",
      detail: "Suggest recipes for empty slots",
      icon: "spark",
      run: fill,
    },
    {
      label: "Build grocery list",
      detail: "Items and estimated cost",
      icon: "groceries",
      run: () => setBuilding(true),
    },
    {
      label: "Clear week",
      detail: "Asks before removing anything",
      icon: "trash",
      run: askClear,
    },
    {
      label: compact ? "Show full cards" : "Show compact cards",
      detail: "Only the name and the macro bar",
      icon: "compact",
      run: toggleCompact,
    },
    {
      label: "This week",
      detail: weekRange(weekDays(thisWeek)),
      icon: "calendar",
      shortcut: "T",
      run: () => goToWeek(thisWeek),
    },
    {
      label: "Previous week",
      detail: weekRange(weekDays(weekAt(-1))),
      icon: "prev",
      shortcut: "[",
      run: () => goToWeek(weekAt(-1)),
    },
    {
      label: "Next week",
      detail: weekRange(weekDays(weekAt(1))),
      icon: "next",
      shortcut: "]",
      run: () => goToWeek(weekAt(1)),
    },
    {
      label: drawerOpen ? "Hide recipe drawer" : "Show recipe drawer",
      detail: "Drag recipes onto the board",
      icon: "recipes",
      shortcut: "R",
      run: toggleDrawer,
    },
  ];
  // Ctrl K, / and the search button open the palette of the Shell.
  const { setPageCommands } = useContext(PaletteContext);
  useEffect(() => {
    setPageCommands((query) =>
      planCommands(query, {
        foods,
        number,
        onOpen: (food) => openDialog({ date: defaultDay, food }),
        actions,
      }),
    );
    return () => setPageCommands(null);
  });

  const topBar = (
    <TopBar>
      <DateNav
        unit="week"
        title={`Week ${weekNumber}`}
        detail={weekRange(days)}
        onPrevious={() => goToWeek(weekAt(-1))}
        onNext={() => goToWeek(weekAt(1))}
      />
      <TodayButton
        disabled={isoWeek === thisWeek}
        onClick={() => goToWeek(thisWeek)}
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
          onClick={toggleDrawer}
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
          onClick={() => openDialog({ date: defaultDay })}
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
  const menus: MenuContext = {
    week,
    today,
    number,
    planner,
    canPlan,
    onEdit: (entry) =>
      openDialog({
        entry,
        date: entry.date,
        slot: entry.slot,
        food: foods.find((f) => f.key === foodOf(entry).key) ?? foodOf(entry),
        amount: quantityOf(entry),
      }),
    onDelete: (entry) => setRemoving(entry.id),
    onAdd: (date) => openDialog({ date }),
    fillDay: (date) => {
      const meals = gaps?.filter((gap) => gap.date === date) ?? [];
      return ideas.length || !meals.length
        ? undefined
        : () => setSuggested(meals);
    },
  };

  async function remove(entry: MealEntry) {
    if (!(await planner.remove(entry))) return;
    setRemoving(null);
    setDraft(null);
    // The card had the focus.
    document.getElementById(`add-${entry.date}-${entry.slot}`)?.focus();
  }
  function drop(what: Dragged, spot: Spot, beforeId: number | null) {
    if ("recipeId" in what) {
      const food = recipeFood(what.recipeId);
      if (food) void planner.add(food, 1, spot, beforeId);
      return;
    }
    const entry = entries.find((e) => e.id === what.mealId);
    if (!entry) return;
    if (!what.copy) void planner.move(entry, spot, beforeId);
    else if (canPlan(entry)) void planner.copy(entry, spot, beforeId);
  }
  /** Lights a day up for a moment, once it is in view. */
  function showDay(date: string) {
    document
      .getElementById(`day-${date}`)
      ?.scrollIntoView({ block: "start", inline: "center" });
    setPointed(date);
    setTimeout(() => setPointed(null), 1400);
  }
  /** The recipe waits for a slot: the first empty one takes the focus. */
  function place(recipe: RecipeSummary | null) {
    setPlacing(recipe);
    const empty = week
      .flatMap(({ date, meals }) => meals.map((meal) => ({ ...meal, date })))
      .find((meal) => meal.date >= today && !meal.entries.length);
    if (recipe && empty)
      document.getElementById(`add-${empty.date}-${empty.slot}`)?.focus();
  }

  const lastWeek = entriesOf(plans.get(weekAt(-1))).length;
  const goal = targets?.kcal;
  return (
    <>
      <main
        className={ui.page}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          if (placing) setPlacing(null);
          else setSuggested([]);
        }}
      >
        {topBar}
        <div
          className={`${styles.content} ${drawerOpen ? styles.isDockOpen : ""}`}
        >
          {targets ? (
            <Hero
              week={week}
              today={today}
              weekNumber={weekNumber}
              when={relativeWeek(monday, weekDays(thisWeek)[0]!)}
              targets={targets}
              gaps={gaps}
              suggested={ideas}
              groceries={estimate.data}
              onPoint={setPointed}
              onDay={showDay}
              onFillGaps={fill}
              onBuildList={() => setBuilding(true)}
            />
          ) : (
            <p>
              <a href="/targets">Set targets</a> to compare your week with a
              goal.
            </p>
          )}
          {problem && !draft && !copying && <p role="alert">{problem}</p>}
          <section
            className={boardStyles.planner}
            aria-labelledby="board-title"
          >
            <div className={ui.sectionHead}>
              <div>
                <h2 className={ui.sectionTitle} id="board-title">
                  Week board
                </h2>
                <p className={ui.sectionSub}>
                  Drag recipes from the drawer. Hold Alt while dragging a card
                  to copy it.
                </p>
              </div>
              <div className={boardStyles.bhActs}>
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
                  aria-pressed={compact}
                  title="Only the name and the macro bar"
                  onClick={toggleCompact}
                >
                  <Icon name="compact" />
                  Compact
                </button>
                <MenuButton
                  className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
                  label="Copy week"
                  title={`Copy into Week ${weekNumber}`}
                  items={[
                    {
                      label: "Copy last week here",
                      icon: "copy",
                      hint: lastWeek
                        ? `W${weekNumberOf(weekAt(-1))} · ${lastWeek}`
                        : "empty",
                      disabled: !lastWeek,
                      run: () => openCopy(weekAt(-1)),
                    },
                    {
                      label: "Copy this week to next week",
                      icon: "next",
                      hint: entries.length
                        ? `→ W${weekNumberOf(weekAt(1))}`
                        : "empty",
                      disabled: !entries.length,
                      run: copyToNextWeek,
                    },
                    {
                      label: "Choose a week…",
                      icon: "calendar",
                      run: () => openCopy(),
                    },
                  ]}
                >
                  <Icon name="copy" />
                  Copy week
                </MenuButton>
                <button
                  type="button"
                  className={`${ui.btn} ${ui.btnGhost} ${ui.btnSm}`}
                  onClick={askClear}
                >
                  <Icon name="trash" />
                  Clear week
                </button>
              </div>
            </div>
            <Legend />
            {clearing && (
              <ClearWeek
                weekNumber={weekNumber}
                planned={planned}
                saving={saving}
                onKeep={() => setClearing(false)}
                onClear={async () => {
                  if (await planner.clearWeek()) setClearing(false);
                }}
              />
            )}
            {!clearing && !entries.length && days[6]! >= today && (
              <EmptyWeek
                weekNumber={weekNumber}
                onCopy={lastWeek ? () => openCopy(weekAt(-1)) : undefined}
                onDraft={gaps?.length && !ideas.length ? fill : undefined}
              />
            )}
            {ideas.length > 0 && goal && (
              <Suggestions
                suggested={ideas}
                week={week}
                goal={goal}
                saving={saving}
                onDiscard={() => setSuggested([])}
                onAccept={() => void planner.accept(ideas)}
              />
            )}
            <Board
              week={week}
              weekName={`W${weekNumber}`}
              way={shown.way}
              targets={targets}
              gaps={gaps ?? []}
              suggested={ideas}
              drawingOf={(id) => recipeFood(id)?.drawing}
              placing={placing?.name}
              removing={removing}
              compact={compact}
              touched={planner.touched}
              pointed={pointed}
              menus={menus}
              onPoint={setPointed}
              onAdd={(date, slot) => {
                const food = placing && recipeFood(placing.id);
                if (!food || !slot) return openDialog({ date, slot });
                setPlacing(null);
                void planner.add(food, 1, { date, slot });
              }}
              onKeep={() => setRemoving(null)}
              onRemove={remove}
              onDrop={drop}
              onAccept={(meal) => void planner.accept([meal])}
              onSkip={(meal) =>
                setSuggested(ideas.filter((idea) => !isMeal(meal)(idea)))
              }
            />
          </section>
        </div>
        <RecipeDrawer
          open={drawerOpen}
          recipes={recipes ?? []}
          placing={placing}
          onPlace={place}
          onAdd={(recipe) =>
            openDialog({ date: defaultDay, food: recipeFood(recipe.id) })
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
      </main>
      {draft && (
        <MealDialog
          draft={draft}
          week={week}
          today={today}
          weekName={`Week ${weekNumber} · ${weekRange(days)}`}
          foods={foods}
          targets={targets}
          saving={saving}
          problem={problem}
          onSave={async (food: Food, amount, spot) => {
            const { entry } = draft;
            const saved = await (entry
              ? planner.update(entry, food, amount, spot)
              : planner.add(food, amount, spot));
            if (saved) setDraft(null);
          }}
          onRemove={remove}
          onClose={() => setDraft(null)}
        />
      )}
      {copying && nearby.every((near) => plans.has(near)) && (
        <CopyDialog
          key={isoWeek}
          sources={nearby.map((near) => plans.get(near)!)}
          from={copying.from}
          into={plan}
          thisWeek={thisWeek}
          goal={goal ?? 2000}
          saving={saving}
          problem={problem}
          onCopy={async (from, replace) => {
            if (await planner.copyWeek(from, replace)) setCopying(null);
          }}
          onClose={() => setCopying(null)}
        />
      )}
      {building && (
        <GroceryDialog
          isoWeek={isoWeek}
          today={today}
          onBuilt={() => navigate(`/groceries/${isoWeek}`)}
          onClose={() => setBuilding(false)}
        />
      )}
      <Toasts
        toasts={planner.toasts}
        above={drawerOpen}
        onClose={planner.closeToast}
      />
    </>
  );
}

const Legend = () => (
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
);

/** /plan has no week yet: go to this one, and replace it so Back works. */
export function CurrentPlan() {
  useEffect(() => {
    const today = new Date().toLocaleDateString("en-CA");
    navigate(`/plan/${isoWeekOf(today)}`, true);
  }, []);
  return null;
}
