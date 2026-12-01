// SPEC-002 US-3 (AC-4, AC-5, AC-7, AC-10): browse, search, filter and sort
// recipes. The page fetches; RecipeList stays props-only.
import { type MealType, type RecipeSort, RecipeSummary } from "@nutrigo/shared";
import { useEffect, useState } from "react";
import { Button } from "../design-system/atoms/Button/index.ts";
import { RecipeList } from "../design-system/organisms/RecipeList/index.ts";
import { NutritionPlot } from "../design-system/organisms/NutritionPlot/index.ts";
import { navigate } from "../router.ts";
import styles from "./RecipesPage.module.css";

const LIST_ERROR =
  "Couldn't load your recipes. Check the connection and try again.";
const VIEW_KEY = "nutrigo.recipes.view";

type View = "list" | "grid";

// AC-7: remembered on this device. Storage can be missing or blocked.
function storedView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

// 35 → "35 min", 75 → "1 h 15 min", 60 → "1 h".
export function formatMinutes(total: number | null | undefined) {
  if (!total) return null;
  const h = Math.floor(total / 60);
  const min = total % 60;
  return [h && `${h} h`, min && `${min} min`].filter(Boolean).join(" ");
}

export function RecipesPage() {
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [mealType, setMealType] = useState<"all" | MealType>("all");
  const [sort, setSort] = useState<RecipeSort>("name");
  const [view, setView] = useState(storedView);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [selected, setSelected] = useState<number[]>();
  const [favouriteError, setFavouriteError] = useState(false);
  const shown = (recipes ?? []).filter(
    (row) => !favouritesOnly || row.favourite,
  );
  const maxKcal = Math.max(1, ...shown.map((r) => r.kcalPerServing));
  const maxProtein = Math.max(1, ...shown.map((r) => r.proteinPerServing ?? 0));

  async function favourite(ids: number[], value: boolean) {
    setFavouriteError(false);
    try {
      const res = await fetch("/api/recipes/favourites", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids, favourite: value }),
      });
      if (!res.ok) throw new Error();
      const updated = ((await res.json()) as { ids: number[] }).ids;
      setRecipes(
        (rows) =>
          rows?.map((row) =>
            updated.includes(row.id) ? { ...row, favourite: value } : row,
          ) ?? null,
      );
    } catch {
      setFavouriteError(true);
    }
  }

  // The API searches, filters and sorts. Each change aborts the request before
  // it; the previous results stay on screen until the new ones arrive.
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ sort });
    if (query.trim()) params.set("q", query.trim());
    if (mealType !== "all") params.set("mealType", mealType);
    setError(false);
    fetch(`/api/recipes?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setRecipes(RecipeSummary.array().parse(await res.json()));
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [query, mealType, sort, attempt]);

  function onViewChange(next: View) {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Not remembered, but the view still switches.
    }
  }

  return (
    <main>
      <div className={styles.head}>
        <h1>Recipes</h1>
        <a href="/ingredients" className={styles.link}>
          Ingredients
        </a>
      </div>
      {recipes && recipes.length > 0 && (
        <>
          <div className={styles.controls}>
            <Button
              variant="ghost"
              aria-pressed={favouritesOnly}
              onClick={() => setFavouritesOnly((value) => !value)}
            >
              Favourites
            </Button>
            <Button
              variant="ghost"
              aria-pressed={Boolean(selected)}
              onClick={() => setSelected(selected ? undefined : [])}
            >
              Select recipes
            </Button>
            {selected && (
              <Button
                variant="ghost"
                disabled={!selected.length}
                onClick={() => void favourite(selected, true)}
              >
                Favourite selected
              </Button>
            )}
          </div>
          <NutritionPlot
            title="Macro map"
            shape="scatter"
            labels={[
              `Calories up to ${Math.round(maxKcal)} kcal`,
              `Protein up to ${Math.round(maxProtein)} g`,
            ]}
            points={shown.flatMap((recipe) =>
              recipe.proteinPerServing === undefined
                ? []
                : [
                    {
                      id: recipe.id,
                      title: `${recipe.name} · ${Math.round(recipe.kcalPerServing)} kcal · ${Math.round(recipe.proteinPerServing)} g protein`,
                      href: `/recipes/${recipe.id}`,
                      x: recipe.kcalPerServing / maxKcal,
                      y: recipe.proteinPerServing / maxProtein,
                    },
                  ],
            )}
          />
        </>
      )}
      {favouriteError && <p role="alert">Couldn’t update your favourites.</p>}
      {error ? (
        <div role="alert" className={styles.alert}>
          <p>{LIST_ERROR}</p>
          <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </Button>
        </div>
      ) : (
        <RecipeList
          recipes={shown.map((r) => ({
            id: r.id,
            href: `/recipes/${r.id}`,
            title: r.name,
            mealType: r.mealType,
            kcal: Math.round(r.kcalPerServing),
            totalTime: formatMinutes(r.totalMin),
            healthScore: r.healthScore,
            rating: r.rating,
            // ponytail: no ingredient mosaic yet, so a card without a photo gets
            // the meal-type placeholder.
            photo: r.photoPath,
            favourite: r.favourite,
            mosaic: [],
          }))}
          loading={recipes === null}
          query={query}
          mealType={mealType}
          sort={sort}
          view={view}
          onQueryChange={setQuery}
          onMealTypeChange={setMealType}
          onSortChange={setSort}
          onViewChange={onViewChange}
          onAdd={() => navigate("/recipes/new")}
          selected={selected}
          onSelect={
            selected
              ? (id, checked) =>
                  setSelected((before = []) =>
                    checked
                      ? [...before, id]
                      : before.filter((value) => value !== id),
                  )
              : undefined
          }
          onFavourite={(id, value) => void favourite([id], value)}
        />
      )}
    </main>
  );
}
