import { formatEUR } from "@nutrigo/shared";
import { useLocale } from "../../../locale.tsx";
import type { ComponentProps } from "react";
import { useState } from "react";
import { Button } from "../../atoms/Button/index.ts";
import { Checkbox } from "../../atoms/Checkbox/index.ts";
import { Field } from "../../atoms/Field/index.ts";
import { Card } from "../../atoms/Card/index.ts";
import { FilterTabs } from "../../atoms/FilterTabs/index.ts";
import { Pill } from "../../atoms/Pill/index.ts";
import { SearchField } from "../../atoms/SearchField/index.ts";
import { SelectPill } from "../../atoms/SelectPill/index.ts";
import styles from "./IngredientList.module.css";

// Category in packages/shared. The tones are the ones the Grocery List design gives them.
export type Category =
  "grains" | "veggies" | "protein" | "fruits" | "dairy" | "others";
type Sort = "name" | "kcal" | "protein";
type Tone = ComponentProps<typeof Pill>["variant"];

export type IngredientListItem = {
  id: number;
  href: string;
  name: string;
  category: Category;
  // Per 100 g.
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
  costPer100g?: number | null;
  recipeUses?: number;
  // Shown as a chip beside the name; null for a manual entry, which is the norm.
  source: string | null;
};

const CATEGORIES: { value: Category; text: string; tone: Tone }[] = [
  { value: "grains", text: "Grains", tone: "green" },
  { value: "veggies", text: "Veggies", tone: "yellow" },
  { value: "protein", text: "Protein", tone: "orange" },
  { value: "fruits", text: "Fruits", tone: "orange" },
  { value: "dairy", text: "Dairy", tone: "yellow" },
  { value: "others", text: "Others", tone: "grey" },
];
const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.value, c]));

const SORTS: { value: Sort; text: string }[] = [
  { value: "name", text: "Name" },
  { value: "kcal", text: "Calories" },
  { value: "protein", text: "Protein" },
];

// The dot is the macro's colour: kcal green, carbs yellow, protein orange, fat grey.
const whole = (n: number) => String(Math.round(n));
const oneDecimal = (n: number) => n.toFixed(1);
const COLUMNS = [
  { key: "kcal", text: "kcal", dot: styles.kcal, show: whole },
  { key: "carbs", text: "Carbs g", dot: styles.carbs, show: oneDecimal },
  { key: "protein", text: "Protein g", dot: styles.protein, show: oneDecimal },
  { key: "fat", text: "Fat g", dot: styles.fat, show: oneDecimal },
] as const;

type Props = {
  // Already filtered and sorted by the page.
  ingredients: IngredientListItem[];
  // How many ingredients each tab holds, before the search and category filter.
  counts: Record<"all" | Category, number>;
  loading?: boolean;
  query: string;
  searchInHeader?: boolean;
  category: "all" | Category;
  sort: Sort;
  onQueryChange: (query: string) => void;
  onCategoryChange: (category: "all" | Category) => void;
  onSortChange: (sort: Sort) => void;
  onAdd: () => void;
  selected?: readonly number[];
  onSelect?: (id: number, selected: boolean) => void;
  onEdit?: (
    id: number,
    key: (typeof COLUMNS)[number]["key"],
    value: number,
  ) => void;
};

// The ingredients table of design "A · Table". Props only: the page fetches, filters and sorts.
export function IngredientList({
  ingredients,
  counts,
  loading = false,
  query,
  searchInHeader,
  category,
  sort,
  onQueryChange,
  onCategoryChange,
  onSortChange,
  onAdd,
  selected = [],
  onSelect,
  onEdit,
}: Props) {
  const locale = useLocale();
  const showCosts = ingredients.some(
    ({ costPer100g, recipeUses }) =>
      costPer100g != null || recipeUses !== undefined,
  );
  const money = (cents: number | null | undefined) =>
    cents == null ? "—" : formatEUR(Math.round(cents), locale);
  const [editing, setEditing] = useState<{
    id: number;
    key: (typeof COLUMNS)[number]["key"];
    value: string;
  }>();
  const filtered = query !== "" || category !== "all";
  const tabs = [{ value: "all", text: "All" }, ...CATEGORIES].map((c) => ({
    value: c.value as "all" | Category,
    text: `${c.text} ${counts[c.value as "all" | Category]}`,
  }));

  let body;
  if (loading) {
    body = (
      <p role="status" className={styles.status}>
        Loading ingredients…
      </p>
    );
  } else if (ingredients.length === 0 && filtered) {
    body = (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>No ingredients match</p>
        <p>Try another search or category.</p>
      </div>
    );
  } else if (ingredients.length === 0) {
    body = (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>No ingredients yet</p>
        <p>Add one to start building recipes.</p>
        <Button icon="add" onClick={onAdd}>
          Add your first ingredient
        </Button>
      </div>
    );
  } else {
    body = (
      <Card>
        <div className={styles.scroll}>
          <table
            className={`${styles.table} ${showCosts ? styles.withCosts : ""}`}
            aria-label="Ingredients, nutrition per 100 g"
          >
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Category</th>
                {COLUMNS.map((c) => (
                  <th key={c.key} scope="col" className={styles.num}>
                    <span className={`${styles.dot} ${c.dot}`} aria-hidden />
                    {c.text}
                  </th>
                ))}
                {showCosts && (
                  <>
                    <th scope="col" className={styles.num}>
                      Price / 100 g
                    </th>
                    <th scope="col" className={styles.num}>
                      Cost / 10 g protein
                    </th>
                    <th scope="col" className={styles.num}>
                      Used in recipes
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {ingredients.map((i) => (
                <tr key={i.id} className={styles.row}>
                  <th scope="row">
                    {onSelect && (
                      <Checkbox
                        label={`Compare ${i.name}`}
                        checked={selected.includes(i.id)}
                        onChange={(event) =>
                          onSelect(i.id, event.target.checked)
                        }
                      />
                    )}
                    <a href={i.href} className={styles.link}>
                      {i.name}
                    </a>
                    {i.source && (
                      <span className={styles.source}>
                        <Pill variant="grey">{i.source}</Pill>
                      </span>
                    )}
                  </th>
                  <td>
                    <Pill variant={CATEGORY[i.category]?.tone ?? "grey"}>
                      {CATEGORY[i.category]?.text ?? i.category}
                    </Pill>
                  </td>
                  {COLUMNS.map((c) => (
                    <td key={c.key} className={styles.num}>
                      {onEdit &&
                      editing?.id === i.id &&
                      editing.key === c.key ? (
                        <form
                          className={styles.editForm}
                          onSubmit={(event) => {
                            event.preventDefault();
                            const n = Number(editing.value.replace(",", "."));
                            if (
                              !editing.value.trim() ||
                              !Number.isFinite(n) ||
                              n < 0
                            )
                              return;
                            onEdit(i.id, c.key, n);
                            setEditing(undefined);
                          }}
                        >
                          <Field
                            autoFocus
                            label={`${c.text} for ${i.name}`}
                            inputMode="decimal"
                            value={editing.value}
                            onChange={(event) =>
                              setEditing({
                                ...editing,
                                value: event.target.value,
                              })
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Escape") setEditing(undefined);
                            }}
                          />
                          <Button size="sm" type="submit">
                            Save
                          </Button>
                        </form>
                      ) : onEdit ? (
                        <>
                          {c.show(i[c.key])}
                          <button
                            className={styles.editable}
                            type="button"
                            aria-label={`Edit ${c.text} for ${i.name} · ${c.show(i[c.key])}`}
                            onClick={() =>
                              setEditing({
                                id: i.id,
                                key: c.key,
                                value: String(i[c.key]),
                              })
                            }
                          />
                        </>
                      ) : (
                        c.show(i[c.key])
                      )}
                    </td>
                  ))}
                  {showCosts && (
                    <>
                      <td className={styles.num}>{money(i.costPer100g)}</td>
                      <td className={styles.num}>
                        {money(
                          i.costPer100g != null && i.protein > 0
                            ? (i.costPer100g * 10) / i.protein
                            : null,
                        )}
                      </td>
                      <td className={styles.num}>{i.recipeUses ?? "—"}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    );
  }

  return (
    // Not a landmark: the page's <main> is one.
    <div className={styles.ingredients}>
      <div className={styles.toolbar}>
        {!searchInHeader && (
          <span className={styles.search}>
            <SearchField
              label="Search ingredients"
              size="sm"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
            />
          </span>
        )}
        <FilterTabs
          label="Category"
          options={tabs}
          value={category}
          onChange={onCategoryChange}
        />
        <span className={styles.sort}>
          <span aria-hidden="true">Sort by:</span>
          <SelectPill
            label="Sort by"
            options={SORTS}
            value={sort}
            // The options are SORTS, so the value is a Sort.
            onChange={(e) => onSortChange(e.target.value as Sort)}
          />
        </span>
      </div>
      {body}
    </div>
  );
}
