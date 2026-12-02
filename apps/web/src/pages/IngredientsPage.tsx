// SPEC-002 US-1 and US-6 (AC-1, AC-2, AC-9 to AC-15): browse, search, filter, sort, add, edit
// and delete ingredients. The only page that fetches; the organisms stay props-only.
import {
  Ingredient,
  IngredientCandidate,
  IngredientInput,
  macroTrianglePoint,
  toGrams,
  type Source,
} from "@nutrigo/shared";
import { useEffect, useState, type ComponentProps } from "react";
import { SearchField } from "../design-system/atoms/SearchField/index.ts";
import { Button } from "../design-system/atoms/Button/index.ts";
import { Select } from "../design-system/atoms/Select/index.ts";
import { ChartTable } from "../design-system/organisms/ChartTable/index.ts";
import { PageHeader } from "../design-system/molecules/PageHeader/index.ts";
import { FeaturePanel } from "../design-system/organisms/FeaturePanel/index.ts";
import { NutritionPlot } from "../design-system/organisms/NutritionPlot/index.ts";
import { IngredientEditor } from "../design-system/organisms/IngredientEditor/index.ts";
import { IngredientList } from "../design-system/organisms/IngredientList/index.ts";
import { SearchPicker } from "../design-system/organisms/SearchPicker/index.ts";
import { navigate } from "../router.ts";
import styles from "./IngredientsPage.module.css";

const LIST_ERROR =
  "Couldn't load your ingredients. Check the connection and try again.";
const LOAD_ERROR =
  "Couldn't load the ingredient. Check the connection and try again.";
const CONFLICT_ERROR = "An ingredient with this name already exists.";
const SAVE_ERROR =
  "Couldn't save the ingredient. Your input is kept, try again.";
const DELETE_CONFLICT = "This ingredient can't be deleted.";
const DELETE_ERROR = "Couldn't delete the ingredient. Try again.";
const USED_BY_PREFIX = "Used by these recipes: ";

// Source from packages/shared, in the wording SPEC-002 §4 uses. A manual entry is the norm,
// so it shows no chip (AC-15).
const SOURCE_LABEL: Record<Exclude<Source, "manual">, string> = {
  off: "Open Food Facts",
  ciqual: "Ciqual",
  ai_estimate: "AI estimate",
};

type ListProps = ComponentProps<typeof IngredientList>;

function costPer100g(i: Ingredient) {
  if (
    i.priceCents == null ||
    !i.pricePackQty ||
    !i.pricePackUnit ||
    (i.pricePackUnit !== "g" && !i.gramsPerUnit)
  )
    return null;
  return (i.priceCents * 100) / toGrams(i.pricePackQty, i.pricePackUnit, i);
}

const toItem = (i: Ingredient): ListProps["ingredients"][number] => ({
  id: i.id,
  href: `/ingredients/${i.id}`,
  name: i.name,
  category: i.category,
  kcal: i.kcal100g,
  carbs: i.carbs100g,
  protein: i.protein100g,
  fat: i.fat100g,
  costPer100g: costPer100g(i),
  recipeUses: i.recipeUses,
  source: i.source === "manual" ? null : SOURCE_LABEL[i.source],
});

export function IngredientsPage({ path }: { path: string }) {
  if (path === "/ingredients/new") return <NewIngredient />;
  const editId = /^\/ingredients\/(\d+)$/.exec(path)?.[1];
  if (editId) return <EditIngredient key={editId} id={editId} />;
  return <BrowseIngredients />;
}

function BrowseIngredients() {
  const [ingredients, setIngredients] = useState<Ingredient[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ListProps["category"]>("all");
  const [sort, setSort] = useState<ListProps["sort"]>("name");
  const [selected, setSelected] = useState<number[]>();
  const [compare, setCompare] = useState(false);
  const [editStatus, setEditStatus] = useState("");

  async function edit(
    id: number,
    key: "kcal" | "carbs" | "protein" | "fat",
    value: number,
  ) {
    try {
      const res = await fetch(`/api/ingredients/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ [`${key}100g`]: value }),
      });
      if (!res.ok) throw new Error();
      const row = Ingredient.parse(await res.json());
      setIngredients(
        (previous) =>
          previous?.map((item) =>
            item.id === row.id ? { ...item, ...row } : item,
          ) ?? null,
      );
      setEditStatus("");
    } catch {
      setEditStatus("Couldn’t save this value. Try again.");
    }
  }

  async function load() {
    setError(null);
    try {
      const res = await fetch("/api/ingredients");
      if (!res.ok) throw new Error();
      setIngredients(Ingredient.array().parse(await res.json()));
    } catch {
      setError(LIST_ERROR);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // ponytail: filter the saved library in the browser. The import catalog is searched on the API.
  const all = ingredients ?? [];
  const counts: ListProps["counts"] = {
    all: all.length,
    grains: 0,
    veggies: 0,
    protein: 0,
    fruits: 0,
    dairy: 0,
    others: 0,
  };
  for (const i of all) counts[i.category]++;
  const shown = all
    .filter(
      (i) =>
        i.name.toLowerCase().includes(query.toLowerCase()) &&
        (category === "all" || i.category === category),
    )
    .map(toItem)
    .sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : b[sort] - a[sort],
    );

  return (
    <main>
      <PageHeader
        title="Ingredients"
        subtitle={
          ingredients
            ? `${ingredients.length} ${ingredients.length === 1 ? "ingredient" : "ingredients"} · values per 100 g`
            : undefined
        }
      >
        <SearchField
          label="Search ingredients"
          size="sm"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button
          variant="ghost"
          onClick={() => navigate("/ingredients/new#import")}
        >
          Import ingredient
        </Button>
        <Button
          aria-keyshortcuts="N"
          onClick={() => navigate("/ingredients/new")}
        >
          Add ingredient
        </Button>
        <Button
          variant="ghost"
          aria-pressed={Boolean(selected)}
          onClick={() => {
            setSelected(selected ? undefined : []);
            setCompare(false);
          }}
        >
          Select to compare
        </Button>
        {selected && (
          <Button
            variant="ghost"
            disabled={selected.length < 2}
            onClick={() => setCompare((value) => !value)}
          >
            {compare ? "Hide comparison" : "Compare selected"}
          </Button>
        )}
      </PageHeader>
      {editStatus && <p role="alert">{editStatus}</p>}
      {!error && (
        <FeaturePanel
          label="Your pantry"
          title="Your ingredients"
          media={
            <NutritionPlot
              embedded
              title="Macro triangle · where each ingredient’s kcal come from"
              shape="triangle"
              labels={["Carbs", "Protein", "Fat"]}
              points={shown.flatMap((item) => {
                const point = macroTrianglePoint(item);
                return point
                  ? [
                      {
                        id: item.id,
                        title: item.name,
                        href: item.href,
                        tone:
                          item.category === "protein"
                            ? "orange"
                            : item.category === "veggies"
                              ? "yellow"
                              : item.category === "grains"
                                ? "green"
                                : "grey",
                        ...point,
                      },
                    ]
                  : [];
              })}
            />
          }
          metrics={[
            { label: "Ingredients", value: all.length },
            {
              label: "Imported",
              value: all.filter((item) => item.source !== null).length,
            },
            {
              label: "Categories",
              value: new Set(all.map((item) => item.category)).size,
            },
            {
              label: "High protein",
              value: all.filter((item) => item.protein100g >= 20).length,
            },
          ]}
        >
          {shown.length > 0 && (
            <div className={styles.pantry}>
              <b>Highest protein per 100 g</b>
              {[...shown]
                .sort((a, b) => b.protein - a.protein)
                .slice(0, 3)
                .map((item) => (
                  <div key={item.id}>
                    <span>{item.name}</span>
                    <strong>{Math.round(item.protein)} g</strong>
                  </div>
                ))}
            </div>
          )}
        </FeaturePanel>
      )}
      {compare && (
        <ChartTable
          caption="Ingredient comparison per 100 g"
          columns={[
            { label: "Ingredient" },
            ...["kcal", "Carbs", "Protein", "Fat"].map((label) => ({
              label,
              numeric: true,
            })),
          ]}
          rows={all
            .filter((item) => selected?.includes(item.id))
            .map((item) => [
              item.name,
              String(item.kcal100g),
              `${item.carbs100g} g`,
              `${item.protein100g} g`,
              `${item.fat100g} g`,
            ])}
        />
      )}
      {error ? (
        <div role="alert" className={styles.alert}>
          <p>{error}</p>
          <Button variant="ghost" onClick={load}>
            Retry
          </Button>
        </div>
      ) : (
        <IngredientList
          searchInHeader
          ingredients={shown}
          counts={counts}
          loading={ingredients === null}
          query={query}
          category={category}
          sort={sort}
          onQueryChange={setQuery}
          onCategoryChange={setCategory}
          onSortChange={setSort}
          onAdd={() => navigate("/ingredients/new")}
          selected={selected}
          onSelect={
            selected
              ? (id, checked) =>
                  setSelected((previous = []) =>
                    checked
                      ? [...previous, id]
                      : previous.filter((value) => value !== id),
                  )
              : undefined
          }
          onEdit={edit}
        />
      )}
    </main>
  );
}

function NewIngredient() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState(() => location.hash === "#import");
  const [candidate, setCandidate] = useState<IngredientCandidate>();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IngredientCandidate[]>([]);
  const [status, setStatus] = useState("");
  const [searching, setSearching] = useState(false);

  async function search() {
    if (searching || query.trim().length < 2) return;
    setSearching(true);
    setStatus("Searching…");
    try {
      const res = await fetch(
        `/api/ingredients/search?${new URLSearchParams({ q: query.trim() })}`,
      );
      if (!res.ok) throw new Error();
      const data = (await res.json()) as {
        items: unknown;
        offUnavailable: boolean;
        manualOnly: boolean;
      };
      const items = IngredientCandidate.array().parse(data.items);
      setResults(items);
      setStatus(
        data.manualOnly
          ? "Sources are off. You can enter the ingredient manually."
          : data.offUnavailable
            ? "Open Food Facts is unavailable. You can search Ciqual or enter values manually."
            : items.length
              ? `${items.length} results`
              : "No results.",
      );
    } catch {
      setResults([]);
      setStatus("Couldn’t search. Try again or enter the ingredient manually.");
    } finally {
      setSearching(false);
    }
  }

  async function onSave(input: IngredientInput) {
    setSaving(true);
    setError(null);
    try {
      const payload = candidate
        ? {
            source: candidate.source,
            externalId: candidate.externalId,
            ingredient: input,
          }
        : input;
      const res = await fetch(
        candidate ? "/api/ingredients/import" : "/api/ingredients",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (res.status === 409) {
        setError(CONFLICT_ERROR);
        return;
      }
      if (!res.ok) throw new Error();
      navigate("/ingredients");
    } catch {
      setError(SAVE_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main>
      {candidate ? (
        <p>
          Review values from {SOURCE_LABEL[candidate.source]}. Enter any missing
          required values before saving.
        </p>
      ) : (
        <Button variant="ghost" onClick={() => setPicker(true)}>
          Search nutrition sources
        </Button>
      )}
      <IngredientEditor
        key={
          candidate ? `${candidate.source}/${candidate.externalId}` : "manual"
        }
        draftIngredient={candidate}
        saving={saving}
        error={error}
        onSave={onSave}
        onCancel={() => navigate("/ingredients")}
      />
      {picker && (
        <SearchPicker
          title="Import an ingredient"
          label="Food name or barcode"
          query={query}
          onQuery={setQuery}
          onSearch={() => void search()}
          status={status}
          loading={searching}
          onClose={() => setPicker(false)}
          items={results.map((item) => ({
            id: `${item.source}/${item.externalId}`,
            label: item.name,
            detail: `${SOURCE_LABEL[item.source]} · ${item.kcal100g ?? "—"} kcal per 100 g`,
            run: () => {
              setCandidate(item);
              setPicker(false);
            },
          }))}
        />
      )}
    </main>
  );
}

function EditIngredient({ id }: { id: string }) {
  const [ingredient, setIngredient] = useState<Ingredient | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedBy, setUsedBy] = useState<string[] | null>(null);
  const [replacement, setReplacement] = useState<{
    options: Ingredient[];
    recipes: { id: number; name: string }[];
  }>();
  const [substitute, setSubstitute] = useState("");
  const [match, setMatch] = useState("weight");
  const [replaceStatus, setReplaceStatus] = useState("");

  async function previewReplacement() {
    try {
      const [foods, recipes] = await Promise.all([
        fetch("/api/ingredients"),
        fetch(`/api/ingredients/${id}/usage`),
      ]);
      if (!foods.ok || !recipes.ok) throw new Error();
      setReplacement({
        options: Ingredient.array()
          .parse(await foods.json())
          .filter((item) => String(item.id) !== id),
        recipes: (await recipes.json()) as { id: number; name: string }[],
      });
      setReplaceStatus("");
    } catch {
      setReplaceStatus("Couldn’t preview the replacement.");
    }
  }

  async function replace() {
    setSaving(true);
    try {
      const res = await fetch(`/api/ingredients/${id}/replace`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ingredientId: Number(substitute), match }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { replacedCount: number };
      setReplaceStatus(`Updated ${data.replacedCount} recipes.`);
      setReplacement(undefined);
    } catch {
      setReplaceStatus(
        "Couldn’t replace this ingredient. Check the selection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function load() {
    setLoadError(null);
    setNotFound(false);
    try {
      const res = await fetch(`/api/ingredients/${id}`);
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) throw new Error();
      setIngredient(Ingredient.parse(await res.json()));
    } catch {
      setLoadError(LOAD_ERROR);
    }
  }

  // Keyed by id, so `id` never changes for this instance.
  useEffect(() => {
    void load();
  }, []);

  async function onSave(input: IngredientInput) {
    setSaving(true);
    setError(null);
    setUsedBy(null);
    try {
      const res = await fetch(`/api/ingredients/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      if (res.status === 409) {
        setError(CONFLICT_ERROR);
        return;
      }
      if (!res.ok) throw new Error();
      navigate("/ingredients");
    } catch {
      setError(SAVE_ERROR);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    setSaving(true);
    setError(null);
    setUsedBy(null);
    try {
      const res = await fetch(`/api/ingredients/${id}`, { method: "DELETE" });
      if (res.status === 409) {
        const body = await res.json();
        const message: string = body.error.message;
        setError(DELETE_CONFLICT);
        setUsedBy(
          message.startsWith(USED_BY_PREFIX)
            ? message.slice(USED_BY_PREFIX.length).split(", ")
            : [],
        );
        return;
      }
      if (!res.ok) throw new Error();
      navigate("/ingredients");
    } catch {
      setError(DELETE_ERROR);
    } finally {
      setSaving(false);
    }
  }

  if (notFound) {
    return (
      <main>
        <h1>Ingredient not found</h1>
        <p>
          <a href="/ingredients">Back to ingredients</a>
        </p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main>
        <div role="alert" className={styles.alert}>
          <p>{loadError}</p>
          <Button variant="ghost" onClick={load}>
            Retry
          </Button>
        </div>
      </main>
    );
  }

  if (ingredient === null) {
    return (
      <main>
        <p role="status">Loading the ingredient…</p>
      </main>
    );
  }

  return (
    <main>
      <IngredientEditor
        ingredient={ingredient}
        saving={saving}
        error={error}
        usedBy={usedBy}
        onSave={onSave}
        onCancel={() => navigate("/ingredients")}
        onDelete={onDelete}
      />
      <div className={styles.replacement}>
        <Button variant="ghost" onClick={previewReplacement}>
          Replace in recipes
        </Button>
      </div>
      {replacement && (
        <section aria-label="Ingredient replacement preview">
          <h2>Recipes that will change</h2>
          {replacement.recipes.length ? (
            <>
              <ul>
                {replacement.recipes.map((recipe) => (
                  <li key={recipe.id}>{recipe.name}</li>
                ))}
              </ul>
              <Select
                label="Replacement"
                value={substitute}
                onChange={(event) => setSubstitute(event.target.value)}
                options={[
                  { value: "", text: "Choose an ingredient" },
                  ...replacement.options.map((item) => ({
                    value: String(item.id),
                    text: item.name,
                  })),
                ]}
              />
              <Select
                label="Keep the same"
                value={match}
                onChange={(event) => setMatch(event.target.value)}
                options={[
                  { value: "weight", text: "Weight" },
                  { value: "energy", text: "Calories" },
                ]}
              />
              <Button disabled={!substitute} loading={saving} onClick={replace}>
                Replace in these recipes
              </Button>
            </>
          ) : (
            <p>No active recipes use this ingredient.</p>
          )}
          <Button variant="ghost" onClick={() => setReplacement(undefined)}>
            Cancel replacement
          </Button>
        </section>
      )}
      {replaceStatus && <p role="status">{replaceStatus}</p>}
    </main>
  );
}
