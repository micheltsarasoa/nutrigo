import {
  Ingredient,
  isoWeekOf,
  Plan,
  RecipeDetail,
  type RecipeInput,
  RecipeSummary,
  type Targets,
} from "@nutrigo/shared";
import {
  type KeyboardEvent,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { z } from "zod";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { navigate } from "../../router.ts";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import { addDays, weekNumberOf } from "../shared/dates.ts";
import type { MenuItem } from "../shared/MenuButton.tsx";
import tools from "../shared/ListTools.module.css";
import { plural } from "../shared/plural.ts";
import { Toasts } from "../shared/Toasts.tsx";
import bar from "../shared/TopBar.module.css";
import {
  BarButton,
  PageTitle,
  SearchButton,
  SearchField,
  TopBar,
} from "../shared/TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { useStored } from "../shared/use-stored.ts";
import { AddToPlan } from "./AddToPlan.tsx";
import type { Advice } from "./advice.ts";
import { BulkBar } from "./BulkBar.tsx";
import { recipeCommands } from "./commands.tsx";
import { DeleteDialog } from "./DeleteDialog.tsx";
import { Editor } from "./Editor.tsx";
import { Hero } from "./Hero.tsx";
import { Library } from "./Library.tsx";
import {
  type Filters,
  filterRecipes,
  isFiltered,
  libraryOf,
  type LibraryRecipe,
  NO_FILTER,
  planned,
  type Sort,
  sortRecipes,
} from "./library.ts";
import { RecipeCard } from "./RecipeCard.tsx";
import { RecipePanel } from "./RecipePanel.tsx";
import styles from "../shared/Page.module.css";
import { useRecipeActions } from "./use-recipe-actions.ts";

const Recipes = z.array(RecipeSummary);
const Ingredients = z.array(Ingredient);

type Props = {
  /** The recipe open over the library. */
  id: number | null;
  /** In the editor. Without an id it is a new recipe. */
  isEditing?: boolean;
  targets: Targets | null | undefined;
};

/** The library of recipes. */
export function RecipesPage({ id, isEditing = false, targets }: Props) {
  const today = new Date().toLocaleDateString("en-CA");
  const isoWeek = isoWeekOf(today);
  const summaries = useApi("/api/recipes", Recipes);
  const week = useApi(`/api/plans/${isoWeek}`, Plan);
  const ingredients = useApi("/api/ingredients", Ingredients);
  const foods = ingredients.data ?? [];
  const detail = useApi(
    id === null ? null : `/api/recipes/${id}`,
    RecipeDetail,
  );

  const [filters, setFilters] = useState(NO_FILTER);
  const changeFilters = (change: Partial<Filters>) =>
    setFilters((old) => ({ ...old, ...change }));
  const [sort, setSort] = useState<Sort>("name");
  const [view, setView] = useStored("nutrigo.recipes.view", "grid");
  const isList = view === "list";
  /** Null when the cards can't be selected. */
  const [selected, setSelected] = useState<ReadonlySet<number> | null>(null);
  const lastSelected = useRef<number | null>(null);
  const search = useRef<HTMLInputElement>(null);

  const entries = (week.data?.days ?? []).flatMap(({ slots }) =>
    Object.values(slots).flat(),
  );
  const recipes = libraryOf(summaries.data ?? [], entries);
  const shown = sortRecipes(filterRecipes(recipes, filters), sort);
  const shownIds = new Set(shown.map((recipe) => recipe.id));
  const chosen = shown.filter((recipe) => selected?.has(recipe.id));
  const mealsLeft = planned(recipes.flatMap(({ uses }) => uses)).length;

  /** Opened from the page: closing it goes back, so the Back button never opens it again. */
  const openedHere = useRef(false);
  function open(next: number) {
    openedHere.current ||= id === null;
    navigate(`/recipes/${next}`, id !== null, true);
  }
  function close() {
    if (openedHere.current) history.back();
    else navigate("/recipes", true, true);
    openedHere.current = false;
  }
  /** ← and → follow the list behind, or the whole library when a filter hides the recipe. */
  const list = id !== null && shownIds.has(id) ? shown : recipes;
  const at = list.findIndex((recipe) => recipe.id === id);
  const goTo = (step: 1 | -1) =>
    open(list[(at + step + list.length) % list.length]!.id);

  /** The editor stands over the panel when it was opened from there. */
  const [isOverPanel, setOverPanel] = useState(false);
  const [newName, setNewName] = useState("");
  function edit(next: number) {
    openedHere.current ||= id === null;
    setOverPanel(id === next);
    navigate(`/recipes/${next}/edit`, false, true);
  }
  function newRecipe(name = "") {
    openedHere.current = true;
    setNewName(name);
    navigate("/recipes/new", false, true);
  }
  function closeEditor() {
    if (isOverPanel || openedHere.current) history.back();
    else navigate(id === null ? "/recipes" : `/recipes/${id}`, true, true);
    if (!isOverPanel) openedHere.current = false;
    setOverPanel(false);
  }

  const actions = useRecipeActions({
    today,
    recipes,
    onSaved() {
      summaries.reload();
      week.reload();
      detail.reload();
    },
    onEdit: edit,
    onGone(gone) {
      if (location.pathname === `/recipes/${gone}`) close();
    },
  });
  const [dialog, setDialog] = useState<
    | { kind: "plan"; recipe: LibraryRecipe }
    | { kind: "delete"; ids: ReadonlySet<number> }
    | null
  >(null);
  const nextWeek = useApi(
    dialog?.kind === "plan"
      ? `/api/plans/${isoWeekOf(addDays(today, 7))}`
      : null,
    Plan,
  );
  function plan(recipe: LibraryRecipe) {
    actions.clearProblem();
    if (week.data) return setDialog({ kind: "plan", recipe });
    week.reload();
    actions.say("Couldn’t read your plan. Try again.", "alert");
  }
  function remove(doomed: LibraryRecipe[]) {
    actions.clearProblem();
    setDialog({ kind: "delete", ids: new Set(doomed.map(({ id }) => id)) });
  }
  // From the latest answer: their planned meals may have just changed.
  const doomed =
    dialog?.kind === "delete"
      ? recipes.filter((recipe) => dialog.ids.has(recipe.id))
      : [];
  async function confirmRemove() {
    const isGone = (id: number) => doomed.some((recipe) => recipe.id === id);
    const last = shown.findIndex(({ id }) => isGone(id));
    const next =
      shown.slice(last).find(({ id }) => !isGone(id)) ??
      shown.findLast(({ id }) => !isGone(id));
    if (!(await actions.remove(doomed))) return;
    setDialog(null);
    // Once the dialog has given the focus back to a card that goes away.
    requestAnimationFrame(() => (cardOf(next?.id) ?? search.current)?.focus());
  }

  async function save(input: RecipeInput | null) {
    if (!input) {
      closeEditor();
      return actions.say("No changes to save", "check");
    }
    if (id !== null) {
      if (!(await actions.update(detail.data!, input))) return;
      setDone(new Map([...done].filter(([recipe]) => recipe !== id)));
      return closeEditor();
    }
    const created = await actions.create(input);
    if (created) navigate(`/recipes/${created.recipe.id}`, true, true);
  }
  function select(id: number, range: boolean) {
    const next = new Set(selected);
    const ids = shown.map((recipe) => recipe.id);
    const from = ids.indexOf(lastSelected.current ?? -1);
    if (range && from >= 0) {
      const to = ids.indexOf(id);
      for (const one of ids.slice(Math.min(from, to), Math.max(from, to) + 1))
        next.add(one);
    } else if (!next.delete(id)) next.add(id);
    lastSelected.current = id;
    setSelected(next);
  }

  function onAdvice(action: Advice["action"]) {
    if (action.kind === "new") return newRecipe();
    if (action.kind === "health") setSort("health");
    else changeFilters({ meal: action.meal, tags: new Set(["protein"]) });
    showLibrary();
  }

  const opened = recipes.find((recipe) => recipe.id === id) ?? null;
  const favourite = (recipe: LibraryRecipe) =>
    void actions.favourite([recipe], !recipe.favourite);
  const menuOf = (recipe: LibraryRecipe): MenuItem[] => {
    const meals = recipe.plannedMeals.length;
    const isCooked = recipe.lastCooked === today;
    return [
      {
        label: "Add to plan…",
        icon: "calendar",
        hint: meals ? `${meals} planned` : "P",
        run: () => plan(recipe),
      },
      { label: "Edit…", icon: "edit", hint: "E", run: () => edit(recipe.id) },
      {
        label: "Duplicate",
        icon: "copy",
        hint: "D",
        run: () => void actions.duplicate(recipe),
      },
      {
        label: recipe.favourite
          ? "Remove from favourites"
          : "Add to favourites",
        icon: "heart",
        hint: "F",
        run: () => favourite(recipe),
      },
      {
        label: "Mark as cooked today",
        icon: "chef",
        hint: isCooked ? "done" : undefined,
        disabled: isCooked,
        run: () => void actions.markCooked(recipe),
      },
      {
        label: "Delete…",
        icon: "trash",
        hint: "Del",
        danger: true,
        run: () => remove([recipe]),
      },
    ];
  };
  /** The keys of a card, and of a dish on the map. */
  function onKey(event: KeyboardEvent, recipe: LibraryRecipe) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if ((event.target as Element).closest("[role=menu]")) return;
    const key = event.key.toLowerCase();
    // With recipes selected, Delete is for all of them.
    if (chosen.length && (key === "delete" || key === "backspace")) return;
    const run = {
      e: () => edit(recipe.id),
      f: () => favourite(recipe),
      p: () => plan(recipe),
      d: () => void actions.duplicate(recipe),
      delete: () => remove([recipe]),
      backspace: () => remove([recipe]),
    }[key];
    if (!run) return;
    event.preventDefault();
    run();
  }

  /** The recipe pointed at, on the map or in the library: the other one lights up. */
  const [pointed, setPointed] = useState<{
    id: number;
    onMap: boolean;
  } | null>(null);
  const litId = (onMap: boolean) =>
    pointed && pointed.onMap !== onMap ? pointed.id : null;

  const [done, setDone] = useState<ReadonlyMap<number, ReadonlySet<number>>>(
    new Map(),
  );
  function tickSteps(steps: ReadonlySet<number>) {
    const recipe = opened!;
    setDone(new Map(done).set(recipe.id, steps));
    if (steps.size === detail.data!.steps.length && steps.size > 0)
      actions.say(
        `All steps done. Enjoy **${recipe.name}**!`,
        "chef",
        undefined,
        recipe.lastCooked === today
          ? undefined
          : {
              label: "Mark cooked",
              run: () => void actions.markCooked(recipe),
            },
      );
  }

  function changeView(list: boolean) {
    setView(list ? "list" : "grid");
    actions.say(
      `${list ? "List" : "Grid"} view, remembered on this device`,
      list ? "list" : "grid",
    );
  }
  const showLibrary = () =>
    document.getElementById("library-title")?.scrollIntoView();

  const number = useNumber();
  const { setPageCommands } = useContext(PaletteContext);
  useEffect(() => {
    setPageCommands((query) =>
      recipeCommands(query, {
        recipes,
        foods: ingredients.data ?? [],
        number,
        isList,
        isSelecting: selected !== null,
        onOpen: open,
        // Once the palette is closed.
        onSearch: () => requestAnimationFrame(() => search.current?.focus()),
        onView: () => changeView(!isList),
        onSelect: () => setSelected(selected ? null : new Set()),
        onFilters(change) {
          changeFilters(change);
          showLibrary();
        },
        onSort(sort) {
          setSort(sort);
          showLibrary();
        },
        onNew: newRecipe,
      }),
    );
    return () => setPageCommands(null);
  });

  const toasts = (
    <Toasts toasts={actions.toasts} onClose={actions.closeToast} />
  );
  const recipe = detail.data;
  const canEdit =
    isEditing &&
    ingredients.data &&
    (id === null || (recipe && !recipe.archivedAt));
  const hasPanel =
    id !== null &&
    (!isEditing || isOverPanel || detail.failed || recipe?.archivedAt);
  const views = [
    { label: "Grid", icon: "grid", list: false },
    { label: "List", icon: "list", list: true },
  ] as const;

  return (
    <>
      <main className={ui.page}>
        <TopBar>
          <PageTitle title="Recipes">
            {summaries.data &&
              `${plural(recipes.length, "recipe")} · ${plural(foods.length, "ingredient")} · ${plural(mealsLeft, "meal")} planned`}
          </PageTitle>
          <SearchField
            ref={search}
            label="Search recipes by name or ingredient"
            placeholder="Search by name or ingredient: dahl, œuf, saumon…"
            query={filters.query}
            onQuery={(query) => changeFilters({ query })}
            onDown={() =>
              document
                .querySelector<HTMLElement>("ul[aria-label=Recipes] button")
                ?.focus()
            }
            onEnter={() => shown[0] && open(shown[0].id)}
          />
          <div className={`${bar.tbActs} ${styles.tbActs}`}>
            <SearchButton label="Commands" icon="spark" />
            <div className={tools.vseg} role="group" aria-label="Layout">
              {views.map(({ label, icon, list }) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={isList === list}
                  aria-keyshortcuts={isList === list ? undefined : "G"}
                  onClick={() => list !== isList && changeView(list)}
                >
                  <Icon name={icon} />
                </button>
              ))}
            </div>
            <BarButton
              icon="select"
              label="Select"
              shortcut="S"
              aria-pressed={selected !== null}
              onClick={() => setSelected(selected ? null : new Set())}
            />
            <BarButton
              icon="add"
              label="New recipe"
              shortcut="N"
              primary
              onClick={() => newRecipe()}
            />
          </div>
        </TopBar>
        <div className={styles.content}>
          {summaries.failed && !summaries.data && (
            <div role="alert">
              <p>Couldn’t load your recipes. Check the connection.</p>
              <TryAgain onClick={summaries.reload} />
            </div>
          )}
          {!summaries.failed && !summaries.data && (
            <p role="status">Loading recipes…</p>
          )}
          {summaries.data && (
            <>
              <Hero
                recipes={recipes}
                shownIds={shownIds}
                openId={id}
                litId={litId(true)}
                onPoint={(id) =>
                  setPointed(id === null ? null : { id, onMap: true })
                }
                onKey={onKey}
                today={today}
                weekNumber={weekNumberOf(isoWeek)}
                targets={targets}
                meal={filters.meal}
                onMeal={(meal) => changeFilters({ meal })}
                onOpen={open}
                onAdvice={onAdvice}
              />
              <Library
                recipes={recipes}
                count={shown.length}
                filters={filters}
                onFilters={changeFilters}
                sort={sort}
                onSort={setSort}
                isList={isList}
                onNew={newRecipe}
              >
                {shown.map((recipe, index) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    index={index}
                    isRow={isList}
                    today={today}
                    query={filters.query}
                    selected={selected && selected.has(recipe.id)}
                    menu={[
                      {
                        label: "Open",
                        icon: "open",
                        hint: "Enter",
                        run: () => open(recipe.id),
                      },
                      ...menuOf(recipe),
                    ]}
                    onOpen={() => open(recipe.id)}
                    onSelect={(range) => select(recipe.id, range)}
                    onFavourite={() => favourite(recipe)}
                    isLit={recipe.id === litId(false)}
                    onPoint={(isOn) =>
                      setPointed(isOn ? { id: recipe.id, onMap: false } : null)
                    }
                    onKey={(event) => onKey(event, recipe)}
                  />
                ))}
              </Library>
            </>
          )}
        </div>
        {selected && (
          <BulkBar
            selected={chosen}
            count={shown.length}
            onAll={(all) => setSelected(all ? shownIds : new Set())}
            onFavourite={(value) => void actions.favourite(chosen, value)}
            onDelete={() => remove(chosen)}
            onDone={() => setSelected(null)}
          />
        )}
      </main>
      {hasPanel ? (
        <RecipePanel
          recipe={recipe}
          own={opened}
          menu={opened ? menuOf(opened) : []}
          place={at < 0 ? null : { at: at + 1, of: list.length }}
          isFiltered={isFiltered(filters)}
          today={today}
          foods={foods}
          targets={targets}
          message={
            detail.failed ? (
              <div role="alert">
                <h2>Couldn’t open this recipe</h2>
                <p>It was deleted, or the connection is lost.</p>
                <TryAgain onClick={detail.reload} />
              </div>
            ) : (
              <p role="status">Loading recipe…</p>
            )
          }
          stepsDone={done.get(id) ?? NO_STEPS}
          onSteps={tickSteps}
          onMove={goTo}
          onClose={close}
          onEdit={() => edit(id)}
          onPlan={() => plan(opened!)}
          onFavourite={() => favourite(opened!)}
          onRate={(rating) => void actions.rate(recipe!, rating)}
          onDuplicate={() => void actions.duplicate(opened!)}
          onCooked={() => void actions.markCooked(opened!)}
          onDelete={() => remove([opened!])}
        >
          {toasts}
        </RecipePanel>
      ) : (
        toasts
      )}
      {canEdit && (
        <Editor
          recipe={recipe}
          meal={filters.meal ?? "dinner"}
          name={newName}
          foods={foods}
          targets={targets}
          saving={actions.saving}
          problem={actions.problem}
          onSave={(input) => void save(input)}
          onDiscard={() => {
            closeEditor();
            actions.say("Changes discarded", "close");
          }}
          onClose={closeEditor}
        />
      )}
      {dialog?.kind === "plan" && (
        <AddToPlan
          recipe={dialog.recipe}
          today={today}
          thisWeek={week.data!}
          nextWeek={nextWeek.data}
          targets={targets ?? null}
          saving={actions.saving}
          problem={actions.problem}
          onAdd={(spot, servings) =>
            void actions
              .addToPlan(dialog.recipe, spot, servings)
              .then((done) => done && setDialog(null))
          }
          onClose={() => setDialog(null)}
        />
      )}
      {doomed.length > 0 && (
        <DeleteDialog
          recipes={doomed}
          today={today}
          saving={actions.saving}
          problem={actions.problem}
          onDelete={() => void confirmRemove()}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

const NO_STEPS: ReadonlySet<number> = new Set();
const cardOf = (id: number | undefined) =>
  document.querySelector<HTMLElement>(`[data-card="${id}"]`);

const TryAgain = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className={`${ui.btn} ${ui.btnSoft}`} onClick={onClick}>
    Try again
  </button>
);
