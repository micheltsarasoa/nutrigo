// SPEC-002 US-4 and US-5 (AC-6, AC-10): open a recipe, scale its servings, see
// nutrition per serving and the health score. The page fetches; RecipeDetail
// stays props-only.
import {
  IsoDate,
  isoWeekOf,
  MealType,
  RecipeDetail,
  scaleQuantities,
} from "@nutrigo/shared";
import { useEffect, useState } from "react";
import { useNumber } from "../locale.tsx";
import { Button } from "../design-system/atoms/Button/index.ts";
import { Field } from "../design-system/atoms/Field/index.ts";
import { Select } from "../design-system/atoms/Select/index.ts";
import {
  RecipeDetail as Detail,
  type RecipeDetailData,
} from "../design-system/organisms/RecipeDetail/index.ts";
import { navigate } from "../router.ts";
import { formatMinutes } from "./RecipesPage.tsx";
import styles from "./RecipePage.module.css";

const LOAD_ERROR =
  "Couldn't load the recipe. Check the connection and try again.";
const DELETE_ERROR = "Couldn't delete the recipe. Try again.";
const DIFFICULTY = { easy: "Easy", medium: "Medium", hard: "Hard" };

const round = (n: number) => String(Math.round(n));

function toDetail(
  recipe: RecipeDetail,
  servings: number,
  num: (n: number) => string,
): RecipeDetailData {
  const n = recipe.nutritionPerServing;
  return {
    title: recipe.name,
    mealType: recipe.mealType,
    description: recipe.description ?? null,
    photo: recipe.photoPath,
    mosaic: [],
    prepTime: formatMinutes(recipe.prepMin),
    cookTime: formatMinutes(recipe.cookMin),
    difficulty: recipe.difficulty ? DIFFICULTY[recipe.difficulty] : null,
    healthScore: recipe.healthScore,
    rating: recipe.rating ?? null,
    macros: {
      kcal: num(Math.round(n.kcal)),
      carbs: round(n.carbs),
      protein: round(n.protein),
      fat: round(n.fat),
    },
    nutrition: [
      { label: "Carbs", value: `${round(n.carbs)} g` },
      { label: "Protein", value: `${round(n.protein)} g` },
      { label: "Fat", value: `${round(n.fat)} g` },
      { label: "Fibre", value: `${round(n.fibre)} g` },
      { label: "Sugars", value: `${round(n.sugars)} g` },
      { label: "Sodium", value: `${round(n.sodiumMg)} mg` },
    ],
    ingredients: scaleQuantities(recipe, servings).map((line) => ({
      quantity: `${line.quantity} ${line.unit}`,
      name: line.name,
    })),
    steps: recipe.steps,
    tools: recipe.tools.map((t) => t.name),
    // One note per non-empty line of the notes field.
    notes: (recipe.notes ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  };
}

export function RecipePage({ id }: { id: string }) {
  const num = useNumber();
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [servings, setServings] = useState(1);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);
  const [adding, setAdding] = useState(false);
  const [planDate, setPlanDate] = useState(() =>
    new Date().toLocaleDateString("en-CA"),
  );
  const [planSlot, setPlanSlot] = useState<MealType>("lunch");
  const [planStatus, setPlanStatus] = useState("");

  async function addToPlan() {
    if (!recipe || !IsoDate.safeParse(planDate).success) return;
    setAdding(true);
    setPlanStatus("");
    try {
      const res = await fetch(`/api/plans/${isoWeekOf(planDate)}/entries`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          date: planDate,
          slot: planSlot,
          recipeId: recipe.id,
          servings,
        }),
      });
      if (!res.ok) throw new Error();
      setPlanning(false);
      setPlanStatus(`Added to the plan for ${planDate}.`);
    } catch {
      setPlanStatus("Couldn’t add this recipe to the plan.");
    } finally {
      setAdding(false);
    }
  }

  async function load() {
    setLoadError(false);
    try {
      const res = await fetch(`/api/recipes/${id}`);
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) throw new Error();
      const loaded = RecipeDetail.parse(await res.json());
      setServings(loaded.servings);
      setRecipe(loaded);
    } catch {
      setLoadError(true);
    }
  }

  // App keys this page by path, so `id` never changes for this instance.
  useEffect(() => {
    void load();
  }, []);

  async function onDelete() {
    if (!recipe || !confirm(`Delete ${recipe.name}?`)) return;
    setDeleting(true);
    setError(null);
    try {
      const url = `/api/recipes/${id}`;
      let res = await fetch(url, { method: "DELETE" });
      if (res.status === 409) {
        const { plannedMeals, eatenCount } = (await res.json()) as {
          plannedMeals: { date: string; slot: string }[];
          eatenCount: number;
        };
        const meals = plannedMeals.map(({ date, slot }) => `${date} · ${slot}`);
        const history =
          eatenCount === 1
            ? "1 meal already eaten stays in your history."
            : `${eatenCount} meals already eaten stay in your history.`;
        if (
          !confirm(
            [
              `Delete anyway? This also removes these planned meals:`,
              ...meals,
              history,
            ].join("\n"),
          )
        )
          return;
        res = await fetch(`${url}?unplan=true`, { method: "DELETE" });
      }
      if (!res.ok) throw new Error();
      navigate("/recipes");
    } catch {
      setError(DELETE_ERROR);
    } finally {
      setDeleting(false);
    }
  }

  if (loadError) {
    return (
      <main>
        <div role="alert" className={styles.alert}>
          <p>{LOAD_ERROR}</p>
          <Button variant="ghost" onClick={load}>
            Retry
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main data-canvas="surface">
      {recipe && (
        <div className={styles.actions}>
          <Button
            variant="ghost"
            icon="prev"
            onClick={() => navigate("/recipes")}
          >
            Recipes
          </Button>
          {!recipe.archivedAt && (
            <>
              <Button
                variant="ghost"
                onClick={() => navigate(`/recipes/${id}/edit`)}
              >
                Edit
              </Button>
              <Button variant="ghost" loading={deleting} onClick={onDelete}>
                Delete
              </Button>
              <Button
                onClick={() => {
                  setPlanSlot(recipe.mealType);
                  setPlanning(true);
                }}
              >
                Add to plan
              </Button>
            </>
          )}
        </div>
      )}
      {recipe?.archivedAt && (
        <p>This recipe is archived and remains in your diary.</p>
      )}
      {planning && recipe && (
        <form
          className={styles.actions}
          aria-label="Add recipe to plan"
          onSubmit={(event) => {
            event.preventDefault();
            void addToPlan();
          }}
        >
          <Field
            label="Day"
            type="date"
            required
            value={planDate}
            onChange={(event) => setPlanDate(event.target.value)}
          />
          <Select
            label="Meal"
            value={planSlot}
            onChange={(event) =>
              setPlanSlot(MealType.parse(event.target.value))
            }
            options={MealType.options.map((value) => ({
              value,
              text: value.charAt(0).toUpperCase() + value.slice(1),
            }))}
          />
          <p>
            {servings} servings ·{" "}
            {num(Math.round(servings * recipe.nutritionPerServing.kcal))} kcal
          </p>
          <Button type="submit" loading={adding}>
            Confirm meal
          </Button>
          <Button variant="ghost" onClick={() => setPlanning(false)}>
            Cancel plan
          </Button>
        </form>
      )}
      {planStatus && <p role="status">{planStatus}</p>}
      {error && (
        <p role="alert" className={styles.alert}>
          {error}
        </p>
      )}
      <Detail
        loading={!recipe && !notFound}
        recipe={recipe && toDetail(recipe, servings, num)}
        servings={servings}
        onServingsChange={setServings}
        onBack={() => navigate("/recipes")}
      />
      {recipe?.scoreFactors && (
        <details>
          <summary>How the health score is calculated</summary>
          <p>
            Every recipe starts at 5 points. These adjustments apply per
            serving.
          </p>
          <ul>
            {recipe.scoreFactors.map(({ label, points }) => (
              <li key={label}>
                {label} · {points > 0 ? "+" : ""}
                {points}
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
