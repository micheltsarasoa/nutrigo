import {
  Ingredient,
  isoWeekOf,
  RecipeSummary,
  type Targets,
} from "@nutrigo/shared";
import { useMemo, useRef, useState } from "react";
import { z } from "zod";
import { ChartTable } from "../../design-system/organisms/ChartTable/index.ts";
import { useNumber } from "../../locale.tsx";
import { navigate } from "../../router.ts";
import ui from "../../shell/ui.module.css";
import { weekNumberOf } from "../shared/dates.ts";
import type { MenuItem } from "../shared/MenuButton.tsx";
import page from "../shared/Page.module.css";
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
import { useToasts } from "../shared/use-toasts.ts";
import { changeFood } from "./api.ts";
import type { Advice } from "./advice.ts";
import { BulkBar } from "./BulkBar.tsx";
import { Hero } from "./Hero.tsx";
import { IngredientPanel } from "./IngredientPanel.tsx";
import { IngredientTable, rowId } from "./IngredientTable.tsx";
import {
  BY_NAME,
  type ColumnKey,
  columnOf,
  type FieldKey,
  FIELDS,
  type Filters,
  filterFoods,
  NO_FILTER,
  type PantryFood,
  pantryOf,
  type Sort,
  sortFoods,
  TAGS,
} from "./pantry.ts";
import { Pantry } from "./Pantry.tsx";

const Ingredients = z.array(Ingredient);
const Recipes = z.array(RecipeSummary);

type Props = {
  /** The ingredient open over the table. */
  id: number | null;
  targets: Targets | null | undefined;
};

/** The ingredients, per 100 g. */
export function IngredientsPage({ id, targets }: Props) {
  const ingredients = useApi("/api/ingredients", Ingredients);
  const recipes = useApi("/api/recipes", Recipes);
  const foods = useMemo(
    () => pantryOf(ingredients.data ?? [], recipes.data ?? []),
    [ingredients.data, recipes.data],
  );
  const isReady = ingredients.data && (recipes.data || recipes.failed);

  const [filters, setFilters] = useState(NO_FILTER);
  const changeFilters = (change: Partial<Filters>) =>
    setFilters((old) => ({ ...old, ...change }));
  const [sort, setSort] = useState<Sort>(BY_NAME);
  const [rows, setRows] = useStored("nutrigo.ingredients.rows", "comfortable");
  const [columns, setColumns] = useStored(
    "nutrigo.ingredients.hidden",
    "sugars sodium",
  );
  const hidden = new Set(columns.split(" ") as ColumnKey[]);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const search = useRef<HTMLInputElement>(null);

  const shown = sortFoods(filterFoods(foods, filters), sort);
  const shownIds = new Set(shown.map((food) => food.id));
  const hasAll =
    shown.length > 0 && shown.every((food) => selected.has(food.id));

  /** Opened from the page: closing it goes back, so the Back button never opens it again. */
  const openedHere = useRef(false);
  function open(next: number) {
    openedHere.current ||= id === null;
    navigate(`/ingredients/${next}`, id !== null, true);
  }
  function close() {
    if (openedHere.current) history.back();
    else navigate("/ingredients", true, true);
    openedHere.current = false;
  }
  const opened = foods.find((food) => food.id === id) ?? null;
  /** ← and → follow the table, or all the ingredients when a filter hides this one. */
  const list = id !== null && shownIds.has(id) ? shown : foods;
  const at = list.findIndex((food) => food.id === id);
  const goTo = (step: 1 | -1) =>
    open(list[(at + step + list.length) % list.length]!.id);

  // The dialogs and the changes come in step 4 of docs/pages/ingredients.md.
  const { toasts, say, closeToast } = useToasts();
  const later = () => say("Not ready yet: it comes in step 4", "tool");
  const number = useNumber();
  async function change(food: PantryFood, key: FieldKey, value: number) {
    const field = FIELDS[key];
    const before = food[field] ?? null;
    const save = async (next: number | null) => {
      try {
        await changeFood(food.id, { [field]: next });
        ingredients.reload();
        return true;
      } catch {
        say("Couldn’t save the change. Try again.", "alert");
        return false;
      }
    };
    if (!(await save(value))) return;
    say(
      `**${food.name}**: ${columnOf(key).name.toLowerCase()} ${number(value)} ${columnOf(key).unit}`,
      "edit",
      () => void save(before),
    );
  }
  /** Until step 4: the comparison of the old page, under the table. */
  const [isComparing, setComparing] = useState(false);
  const chosen = foods.filter((food) => selected.has(food.id));
  const create = () => navigate("/ingredients/new");
  const importFood = () => navigate("/ingredients/new#import");

  const showTable = () =>
    document.getElementById("table-title")?.scrollIntoView();
  function onAdvice(action: Advice["action"]) {
    if (action.kind === "import") return importFood();
    if (action.kind === "open") return open(action.id);
    changeFilters({ ...NO_FILTER, tags: new Set([action.tag]) });
    showTable();
  }

  const menuOf = (food: PantryFood): MenuItem[] => [
    {
      label: "Edit",
      icon: "edit",
      hint: "E",
      run: () => navigate(`/ingredients/${food.id}/edit`),
    },
    { label: "Duplicate", icon: "copy", hint: "D", run: later },
    {
      label: "Compare with its closest match",
      icon: "compare",
      hint: "C",
      run: later,
    },
    { label: "Find it in CIQUAL", icon: "database", run: importFood },
    {
      label: food.recipes.length ? "Delete…" : "Delete",
      icon: "trash",
      hint: "Del",
      danger: true,
      run: later,
    },
  ];
  const messages = <Toasts toasts={toasts} onClose={closeToast} />;
  return (
    <>
      <main className={ui.page}>
        <TopBar>
          <PageTitle title="Ingredients">
            {isReady &&
              `${plural(foods.length, "ingredient")} · ${foods.filter(TAGS.imported.has).length} imported · ${plural(recipes.data?.length ?? 0, "recipe")}`}
          </PageTitle>
          <SearchField
            ref={search}
            label="Search ingredients"
            placeholder="Search by name: oat, lentilles, œuf…"
            query={filters.query}
            onQuery={(query) => changeFilters({ query })}
            onDown={() => document.getElementById(rowId(shown[0]?.id))?.focus()}
            onEnter={() => shown[0] && open(shown[0].id)}
          />
          <div className={`${bar.tbActs} ${page.tbActs}`}>
            <SearchButton label="Commands" icon="spark" />
            <BarButton
              icon="import"
              label="Import"
              shortcut="I"
              onClick={importFood}
            />
            <BarButton
              icon="add"
              label="New ingredient"
              shortcut="N"
              primary
              onClick={create}
            />
          </div>
        </TopBar>
        <div className={page.content}>
          {ingredients.failed && (
            <div role="alert">
              <p>Couldn’t load your ingredients. Check the connection.</p>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnSoft}`}
                onClick={ingredients.reload}
              >
                Try again
              </button>
            </div>
          )}
          {!ingredients.failed && !isReady && (
            <p role="status">Loading ingredients…</p>
          )}
          {isReady && (
            <>
              <Hero
                foods={foods}
                shownIds={shownIds}
                selected={selected}
                openId={id}
                category={filters.category}
                onCategory={(category) => changeFilters({ category })}
                weekNumber={weekNumberOf(
                  isoWeekOf(new Date().toLocaleDateString("en-CA")),
                )}
                onOpen={open}
                onAdvice={onAdvice}
              />
              <Pantry
                foods={foods}
                count={shown.length}
                filters={filters}
                onFilters={changeFilters}
                sort={sort}
                onSort={setSort}
                isCompact={rows === "compact"}
                onCompact={(compact) =>
                  setRows(compact ? "compact" : "comfortable")
                }
                hidden={hidden}
                onHide={(next) => setColumns([...next].join(" "))}
                onNew={create}
                onImport={importFood}
              >
                <IngredientTable
                  foods={foods}
                  shown={shown}
                  query={filters.query}
                  sort={sort}
                  onSort={setSort}
                  isCompact={rows === "compact"}
                  hidden={hidden}
                  selected={selected}
                  onSelect={setSelected}
                  onOpen={open}
                  onChange={(food, key, value) => void change(food, key, value)}
                  menuOf={(food) => [
                    {
                      label: "Open",
                      icon: "open",
                      hint: "Enter",
                      run: () => open(food.id),
                    },
                    ...menuOf(food),
                  ]}
                  onLeaveTop={() => search.current?.focus()}
                />
              </Pantry>
              {isComparing && chosen.length > 1 && (
                <ChartTable
                  caption="Ingredient comparison per 100 g"
                  columns={[
                    { label: "Ingredient" },
                    ...["kcal", "Carbs", "Protein", "Fat"].map((label) => ({
                      label,
                      numeric: true,
                    })),
                  ]}
                  rows={chosen.map((food) => [
                    food.name,
                    String(food.kcal100g),
                    `${food.carbs100g} g`,
                    `${food.protein100g} g`,
                    `${food.fat100g} g`,
                  ])}
                />
              )}
            </>
          )}
        </div>
        {selected.size > 0 && (
          <BulkBar
            selected={chosen}
            hasAll={hasAll}
            onAll={() => setSelected(hasAll ? new Set() : shownIds)}
            onCompare={() => setComparing(!isComparing)}
            onCategory={later}
            onDelete={later}
            onDone={() => setSelected(new Set())}
          />
        )}
      </main>
      {id === null ? (
        messages
      ) : (
        <IngredientPanel
          food={isReady ? opened : null}
          foods={foods}
          place={at < 0 ? null : { at: at + 1, of: list.length }}
          targets={targets}
          menu={opened ? menuOf(opened) : []}
          message={
            isReady || ingredients.failed ? (
              <div role="alert">
                <h2>Couldn’t open this ingredient</h2>
                <p>It was deleted, or the connection is lost.</p>
              </div>
            ) : (
              <p role="status">Loading ingredient…</p>
            )
          }
          onMove={goTo}
          onClose={close}
          onEdit={() => navigate(`/ingredients/${id}/edit`)}
          onDuplicate={later}
          onCompare={later}
          onDelete={later}
          onReplace={later}
          onFixKcal={later}
        >
          {messages}
        </IngredientPanel>
      )}
    </>
  );
}
