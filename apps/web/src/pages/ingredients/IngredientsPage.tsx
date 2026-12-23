import {
  Ingredient,
  type IngredientInput,
  isoWeekOf,
  type NutritionSource,
  RecipeSummary,
  type Targets,
} from "@nutrigo/shared";
import {
  type KeyboardEvent,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { z } from "zod";
import { useNumber } from "../../locale.tsx";
import { navigate } from "../../router.ts";
import { PaletteContext } from "../../shell/palette-commands.ts";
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
import { ciqualUrl, SearchAnswer } from "./api.ts";
import type { Advice } from "./advice.ts";
import { BulkBar } from "./BulkBar.tsx";
import { ingredientCommands } from "./commands.tsx";
import { CompareDialog } from "./CompareDialog.tsx";
import { DeleteDialog } from "./DeleteDialog.tsx";
import {
  blankDraft,
  type Draft,
  draftOf,
  draftOfCandidate,
  previewOf,
} from "./draft.ts";
import { Hero } from "./Hero.tsx";
import { ImportDialog } from "./ImportDialog.tsx";
import { IngredientEditor, type Origin } from "./IngredientEditor.tsx";
import { IngredientPanel } from "./IngredientPanel.tsx";
import { IngredientTable, rowId } from "./IngredientTable.tsx";
import {
  BY_NAME,
  closest,
  type ColumnKey,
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
import { type Replacement, ReplaceDialog } from "./ReplaceDialog.tsx";
import { useIngredientActions } from "./use-ingredient-actions.ts";

const Ingredients = z.array(Ingredient);
const Recipes = z.array(RecipeSummary);

type Props = {
  /** The ingredient open over the table. */
  id: number | null;
  /** The window its address asks for. The editor without an id is for a new one. */
  dialog?: "editor" | "import" | null;
  targets: Targets | null | undefined;
};

/** The ingredients, per 100 g. */
export function IngredientsPage({ id, dialog = null, targets }: Props) {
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

  /** The editor stands over the panel when it was opened from there. */
  const [isOverPanel, setOverPanel] = useState(false);
  /** What a new ingredient starts with. */
  const [seed, setSeed] = useState<{ draft: Draft; origin: Origin | null }>();
  const [toImport, setToImport] = useState<{
    source: NutritionSource;
    query: string;
  }>({ source: "ciqual", query: "" });
  function edit(next: number) {
    actions.clearProblem();
    openedHere.current ||= id === null;
    setOverPanel(id === next);
    navigate(`/ingredients/${next}/edit`, false, true);
  }
  /** `isNext`: takes the place of the window that is open. */
  function openWindow(name: "new" | "import", isNext = false) {
    actions.clearProblem();
    if (id === null) openedHere.current ||= !isNext;
    navigate(`/ingredients/${name}`, isNext || id !== null, true);
  }
  function create(name = "", isNext = false) {
    const category = filters.category ?? "veggies";
    setSeed({ draft: blankDraft(category, name), origin: null });
    openWindow("new", isNext);
  }
  function importFood(source: NutritionSource = "ciqual", query = "") {
    setToImport({ source, query });
    openWindow("import");
  }
  function closeWindow() {
    if (isOverPanel || openedHere.current) history.back();
    else
      navigate(id === null ? "/ingredients" : `/ingredients/${id}`, true, true);
    if (!isOverPanel) openedHere.current = false;
    setOverPanel(false);
    setSeed(undefined);
  }

  /** The Fridge opens with the amount to add. */
  const addToFridge = (food: number) => navigate(`/fridge?add=${food}`);

  const number = useNumber();
  const actions = useIngredientActions({
    foods,
    onSaved() {
      ingredients.reload();
      recipes.reload();
    },
    onEdit: edit,
    onStock: addToFridge,
    onGone(gone) {
      setSelected((old) => new Set([...old].filter((id) => id !== gone)));
      if (location.pathname === `/ingredients/${gone}`) close();
    },
  });
  async function save(input: IngredientInput | null, origin: Origin | null) {
    if (!input) {
      closeWindow();
      return actions.say("No changes to save", "check");
    }
    if (opened) {
      if (await actions.update(opened, input)) closeWindow();
      return;
    }
    const added = previewOf(draftOf(input), origin?.source);
    const isHidden = !filterFoods([added], filters).length;
    const created = await actions.create(input, origin, isHidden);
    if (!created) return;
    // The Fridge asked for it: Back must not open this window again.
    if (new URLSearchParams(location.search).has("fridge"))
      return navigate(`/fridge?add=${created.food.id}`, true);
    closeWindow();
    if (!isHidden) setNewId(created.food.id);
  }
  /** A new row gets the focus once it is in the table. */
  const [newId, setNewId] = useState<number | null>(null);
  const hasNewRow = newId !== null && !dialog && shownIds.has(newId);
  useEffect(() => {
    if (!hasNewRow) return;
    document.getElementById(rowId(newId))?.focus();
    setNewId(null);
  }, [hasNewRow, newId]);

  /** The windows without an address. */
  const [asking, setAsking] = useState<
    | { kind: "compare"; ids: number[] }
    | { kind: "delete"; ids: number[] }
    | { kind: "replace"; id: number; isBlocked: boolean }
    | null
  >(null);
  const chosen = foods.filter((food) => selected.has(food.id));
  const pick = (ids: number[]) =>
    ids.flatMap((id) => foods.find((food) => food.id === id) ?? []);

  function compare(ids: number[]) {
    if (ids.length < 2 || ids.length > 4)
      return actions.say("Select 2 to 4 rows to compare them", "compare");
    setAsking({ kind: "compare", ids });
  }
  /** With the other selected ones, or with the closest ingredient. */
  function compareWith(food: PantryFood) {
    const others = chosen.filter(({ id }) => id !== food.id);
    const isFew = others.length > 0 && others.length < 4;
    const by = isFew ? others : closest(food, foods, 1);
    compare([food.id, ...by.map(({ id }) => id)]);
  }
  function remove(some: PantryFood[]) {
    actions.clearProblem();
    const [first] = some;
    if (some.length === 1 && first!.recipes.length)
      setAsking({ kind: "replace", id: first!.id, isBlocked: true });
    else if (some.some(TAGS.unused.has))
      setAsking({ kind: "delete", ids: some.map(({ id }) => id) });
    else
      actions.say(
        "They are all used in recipes. Open one to replace it everywhere first.",
        "alert",
      );
  }
  function replace(food: PantryFood) {
    actions.clearProblem();
    setAsking({ kind: "replace", id: food.id, isBlocked: false });
  }
  /** Once a window has given the focus back to a row that goes away. */
  const focusRow = (id: number | undefined) =>
    requestAnimationFrame(() =>
      (document.getElementById(rowId(id)) ?? search.current)?.focus(),
    );
  async function confirmRemove(gone: PantryFood[]) {
    const isGone = (food: PantryFood) => gone.includes(food);
    const last = shown.findIndex(isGone);
    const next =
      shown.slice(last).find((food) => !isGone(food)) ??
      shown.findLast((food) => !isGone(food));
    if (!(await actions.remove(gone))) return;
    setAsking(null);
    focusRow(next?.id);
  }
  async function confirmReplace(food: PantryFood, by: Replacement) {
    if (!(await actions.replace(food, by))) return;
    setAsking(null);
    if (by.thenDelete) focusRow(by.by.id);
  }
  async function duplicate(food: PantryFood) {
    const done = await actions.duplicate(food);
    if (done && id === null) setNewId(done.copy.id);
  }
  function select(id: number) {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  }
  /** The keys of a row, of a dot and of a line of the green card. */
  function onKey(event: KeyboardEvent, food: PantryFood) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if ((event.target as Element).closest("[role=menu]")) return;
    const removeIt = () =>
      remove(selected.size > 1 && selected.has(food.id) ? chosen : [food]);
    const run = {
      e: () => edit(food.id),
      d: () => void duplicate(food),
      // With several selected, the button of the selection has this key.
      c: selected.size > 1 ? undefined : () => compareWith(food),
      delete: removeIt,
      backspace: removeIt,
    }[event.key.toLowerCase()];
    if (!run) return;
    event.preventDefault();
    run();
  }
  /** The ingredient pointed at, on the triangle or in a list: the other one lights up. */
  const [pointed, setPointed] = useState<{
    id: number;
    onMap: boolean;
  } | null>(null);
  const point = (onMap: boolean) => (id: number | null) =>
    setPointed(id === null ? null : { id, onMap });
  const litId = (onMap: boolean) =>
    pointed && pointed.onMap !== onMap ? pointed.id : null;

  const showTable = () =>
    document.getElementById("table-title")?.scrollIntoView();
  function onAdvice(action: Advice["action"]) {
    if (action.kind === "import") return importFood();
    if (action.kind === "open") return open(action.id);
    changeFilters({ ...NO_FILTER, tags: new Set([action.tag]) });
    showTable();
  }

  const menuOf = (food: PantryFood, editKcal?: () => void): MenuItem[] => {
    const uses = food.recipes.length;
    const isSelected = selected.has(food.id);
    return [
      {
        label: "Add to Fridge",
        icon: "fridge",
        run: () => addToFridge(food.id),
      },
      { label: "Edit", icon: "edit", hint: "E", run: () => edit(food.id) },
      ...(editKcal
        ? [
            {
              label: "Edit kcal in place",
              icon: "flame" as const,
              hint: "F2",
              run: editKcal,
            },
          ]
        : []),
      {
        label: "Duplicate",
        icon: "copy",
        hint: "D",
        run: () => void duplicate(food),
      },
      {
        label: "Compare with its closest match",
        icon: "compare",
        hint: "C",
        run: () => compareWith(food),
      },
      {
        label: `${isSelected ? "Unselect" : "Select"}${editKcal ? "" : " in the table"}`,
        icon: isSelected ? "close" : "select",
        hint: editKcal && "Space",
        run: () => select(food.id),
      },
      ...(uses && editKcal
        ? [
            {
              label: "Replace in recipes…",
              icon: "swap" as const,
              hint: plural(uses, "recipe"),
              run: () => replace(food),
            },
          ]
        : []),
      ...(editKcal
        ? []
        : [
            {
              label: "Find it in CIQUAL",
              icon: "database" as const,
              run: () => importFood("ciqual", food.name.split(/[ ,]/)[0]),
            },
          ]),
      {
        label: uses ? "Delete…" : "Delete",
        icon: "trash",
        hint: uses && editKcal ? `used in ${uses}` : "Del",
        danger: true,
        run: () => remove([food]),
      },
    ];
  };

  const palette = useContext(PaletteContext);
  const { setPageCommands } = palette;
  const ciqual = useApi(
    palette.query.trim().length >= 3 ? ciqualUrl(palette.query.trim()) : null,
    SearchAnswer,
  );
  const changeRows = () =>
    setRows(rows === "compact" ? "comfortable" : "compact");
  useEffect(() => {
    setPageCommands((query) =>
      ingredientCommands(query, {
        foods,
        selectedCount: selected.size,
        ciqual: ciqual.data?.items ?? [],
        isCompact: rows === "compact",
        number,
        onOpen: open,
        onNew: () => create(),
        onImport: importFood,
        onCompare: () => compare(chosen.map(({ id }) => id)),
        // Once the palette is closed.
        onSearch: () => requestAnimationFrame(() => search.current?.focus()),
        onRows: changeRows,
        onFilters(change) {
          changeFilters(change);
          showTable();
        },
        onSort(sort) {
          setSort(sort);
          showTable();
        },
      }),
    );
    return () => setPageCommands(null);
  });
  const hasPanel =
    id !== null && (dialog !== "editor" || isOverPanel || (isReady && !opened));
  const messages = (
    <Toasts toasts={actions.toasts} onClose={actions.closeToast} />
  );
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
              onClick={() => importFood()}
            />
            <BarButton
              icon="add"
              label="New ingredient"
              shortcut="N"
              primary
              onClick={() => create()}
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
                litId={litId(true)}
                onPoint={point(true)}
                pointedDot={litId(false)}
                onLine={point(false)}
                onKey={onKey}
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
                onImport={(query) => importFood("ciqual", query)}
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
                  onChange={(food, key, value) =>
                    void actions.changeNumber(food, key, value)
                  }
                  onRefused={(problem) =>
                    actions.say(`Not saved. ${problem}`, "alert")
                  }
                  litId={litId(false)}
                  onPoint={point(false)}
                  onKey={onKey}
                  menuOf={(food, editKcal) => [
                    {
                      label: "Open",
                      icon: "open",
                      hint: "Enter",
                      run: () => open(food.id),
                    },
                    ...menuOf(food, editKcal),
                  ]}
                  onLeaveTop={() => search.current?.focus()}
                />
              </Pantry>
            </>
          )}
        </div>
        {selected.size > 0 && (
          <BulkBar
            selected={chosen}
            hasAll={hasAll}
            onAll={() => setSelected(hasAll ? new Set() : shownIds)}
            onCompare={() => compare(chosen.map(({ id }) => id))}
            onCategory={(category) => void actions.moveTo(chosen, category)}
            onDelete={() => remove(chosen)}
            onDone={() => setSelected(new Set())}
          />
        )}
      </main>
      {!hasPanel ? (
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
          onEdit={() => edit(id!)}
          onDuplicate={() => void duplicate(opened!)}
          onCompare={() => compareWith(opened!)}
          onDelete={() => remove([opened!])}
          onReplace={() => replace(opened!)}
          onFixKcal={() => void actions.fixKcal(opened!)}
        >
          {messages}
        </IngredientPanel>
      )}
      {isReady && dialog === "editor" && (id === null || opened) && (
        <IngredientEditor
          food={opened}
          start={
            opened
              ? draftOf(opened)
              : (seed?.draft ?? blankDraft(filters.category ?? "veggies"))
          }
          origin={seed?.origin ?? null}
          foods={foods}
          targets={targets}
          saving={actions.saving}
          problem={actions.problem}
          onSave={(input, origin) => void save(input, origin)}
          onDiscard={() => {
            closeWindow();
            actions.say("Changes discarded", "close");
          }}
          onClose={closeWindow}
        />
      )}
      {isReady && dialog === "import" && (
        <ImportDialog
          foods={foods}
          start={toImport}
          onReview={(food) => {
            setSeed({ draft: draftOfCandidate(food), origin: food });
            openWindow("new", true);
          }}
          onNew={(name) => create(name, true)}
          onOpen={(id) => navigate(`/ingredients/${id}`, true, true)}
          onClose={closeWindow}
        />
      )}
      {asking?.kind === "compare" && (
        <CompareDialog
          foods={pick(asking.ids)}
          pantry={foods}
          onChange={(ids) => setAsking({ kind: "compare", ids })}
          onSelect={() => {
            setSelected(new Set(asking.ids));
            setAsking(null);
            actions.say(
              `Selected ${plural(asking.ids.length, "ingredient")} in the table`,
              "select",
            );
          }}
          onClose={() => setAsking(null)}
        />
      )}
      {asking?.kind === "delete" && (
        <DeleteDialog
          foods={pick(asking.ids).filter(TAGS.unused.has)}
          kept={pick(asking.ids).filter((food) => food.recipes.length > 0)}
          saving={actions.saving}
          problem={actions.problem}
          onDelete={() =>
            void confirmRemove(pick(asking.ids).filter(TAGS.unused.has))
          }
          onClose={() => setAsking(null)}
        />
      )}
      {asking?.kind === "replace" &&
        pick([asking.id]).map((food) => (
          <ReplaceDialog
            key={food.id}
            food={food}
            foods={foods}
            isBlocked={asking.isBlocked}
            saving={actions.saving}
            problem={actions.problem}
            onReplace={(by) => void confirmReplace(food, by)}
            onClose={() => setAsking(null)}
          />
        ))}
    </>
  );
}
