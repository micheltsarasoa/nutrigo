import {
  Ingredient,
  isoWeekOf,
  Plan,
  RecipeDetail,
  RecipeSummary,
  type Targets,
} from "@nutrigo/shared";
import { useRef, useState } from "react";
import { z } from "zod";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { navigate } from "../../router.ts";
import ui from "../../shell/ui.module.css";
import { weekNumberOf } from "../shared/dates.ts";
import type { MenuItem } from "../shared/MenuButton.tsx";
import { plural } from "../shared/plural.ts";
import bar from "../shared/TopBar.module.css";
import {
  BarButton,
  PageTitle,
  SearchButton,
  SearchField,
  TopBar,
} from "../shared/TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import type { Advice } from "./advice.ts";
import { deleteRecipe, saveFavourites, saveRating } from "./api.ts";
import { BulkBar } from "./BulkBar.tsx";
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
import styles from "./RecipesPage.module.css";
import { useView } from "./use-view.ts";

const Recipes = z.array(RecipeSummary);
const Ingredients = z.array(Ingredient);

type Props = {
  /** The recipe open over the library. */
  id: number | null;
  targets: Targets | null | undefined;
};

/** The library of recipes. */
export function RecipesPage({ id, targets }: Props) {
  const today = new Date().toLocaleDateString("en-CA");
  const isoWeek = isoWeekOf(today);
  const summaries = useApi("/api/recipes", Recipes);
  const week = useApi(`/api/plans/${isoWeek}`, Plan);
  const foods = useApi("/api/ingredients", Ingredients).data ?? [];
  const detail = useApi(
    id === null ? null : `/api/recipes/${id}`,
    RecipeDetail,
  );

  const [filters, setFilters] = useState(NO_FILTER);
  const changeFilters = (change: Partial<Filters>) =>
    setFilters((old) => ({ ...old, ...change }));
  const [sort, setSort] = useState<Sort>("name");
  const [isList, setList] = useView();
  /** Null when the cards can't be selected. */
  const [selected, setSelected] = useState<ReadonlySet<number> | null>(null);
  const lastSelected = useRef<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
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

  async function change(save: () => Promise<unknown>) {
    setProblem(null);
    try {
      await save();
    } catch {
      setProblem("Couldn’t save. Check the connection and try again.");
    }
    summaries.reload();
    detail.reload();
  }
  const favourite = (ids: number[], value: boolean) =>
    void change(() => saveFavourites(ids, value));
  const remove = (doomed: { id: number; name: string }[]) =>
    void change(async () => {
      for (const recipe of doomed)
        if ((await deleteRecipe(recipe)) && recipe.id === id) close();
    });
  const edit = (id: number) => navigate(`/recipes/${id}/edit`);
  const newRecipe = () => navigate("/recipes/new");
  const goToPlan = () => navigate("/plan");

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
    document.getElementById("library-title")?.scrollIntoView();
  }

  const opened = recipes.find((recipe) => recipe.id === id) ?? null;
  const menuOf = (recipe: LibraryRecipe): MenuItem[] => [
    { label: "Edit…", icon: "edit", run: () => edit(recipe.id) },
    {
      label: recipe.favourite ? "Remove from favourites" : "Add to favourites",
      icon: "heart",
      run: () => favourite([recipe.id], !recipe.favourite),
    },
    {
      label: "Delete…",
      icon: "trash",
      danger: true,
      run: () => remove([recipe]),
    },
  ];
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
            <div className={styles.vseg} role="group" aria-label="Layout">
              {views.map(({ label, icon, list }) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={isList === list}
                  aria-keyshortcuts={isList === list ? undefined : "G"}
                  onClick={() => setList(list)}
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
              onClick={newRecipe}
            />
          </div>
        </TopBar>
        <div className={styles.content}>
          {problem && <p role="alert">{problem}</p>}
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
                        run: () => open(recipe.id),
                      },
                      ...menuOf(recipe),
                    ]}
                    onOpen={() => open(recipe.id)}
                    onSelect={(range) => select(recipe.id, range)}
                    onFavourite={() =>
                      favourite([recipe.id], !recipe.favourite)
                    }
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
            onFavourite={(value) =>
              favourite(
                chosen.map((recipe) => recipe.id),
                value,
              )
            }
            onDelete={() => remove(chosen)}
            onDone={() => setSelected(null)}
          />
        )}
      </main>
      {id !== null && (
        <RecipePanel
          recipe={detail.data}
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
          onMove={goTo}
          onClose={close}
          onEdit={() => edit(id)}
          onPlan={goToPlan}
          onFavourite={() => favourite([id], !opened?.favourite)}
          onRate={(rating) =>
            void change(() => saveRating(detail.data!, rating))
          }
          onDuplicate={() => {}}
          onCooked={() => {}}
          onDelete={() => remove([detail.data!])}
        />
      )}
    </>
  );
}

const TryAgain = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className={`${ui.btn} ${ui.btnSoft}`} onClick={onClick}>
    Try again
  </button>
);
