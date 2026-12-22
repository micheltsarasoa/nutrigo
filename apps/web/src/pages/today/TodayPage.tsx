import {
  Ingredient,
  MealEntry,
  MealType,
  type Macros,
  Plan,
  RecipeSummary,
  type Targets,
  isoWeekOf,
  nextMealId,
  slotAt,
} from "@nutrigo/shared";
import { useContext, useEffect, useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { useNumber } from "../../locale.tsx";
import { PaletteContext } from "../../shell/palette-commands.ts";
import ui from "../../shell/ui.module.css";
import { type Advice, adviceFor } from "./advice.ts";
import { todayCommands } from "./commands.tsx";
import { addDays, dayName, fullDate, whose } from "../shared/dates.ts";
import { dayOf, type Meal, quantityOf } from "../shared/day.ts";
import { Diary } from "./Diary.tsx";
import { type Draft, EntryDialog } from "./EntryDialog.tsx";
import { foodOf, foodsOf } from "../shared/foods.ts";
import { Hero } from "./Hero.tsx";
import { SideColumn } from "./SideColumn.tsx";
import styles from "./TodayPage.module.css";
import { Toasts } from "../shared/Toasts.tsx";
import { TopBar } from "./TopBar.tsx";
import { useApi } from "../shared/use-api.ts";
import { useDiary } from "./use-diary.ts";

const Entries = MealEntry.array();
const Ingredients = Ingredient.array();
const Recipes = RecipeSummary.array();

export type WeekDay = { date: string; eaten: Macros; planned: Macros };
export type DayBefore = { date: string; meals: Meal[] };

type Props = {
  /** Null when no goal is saved, undefined while loading. */
  targets?: Targets | null;
};

const entriesOf = (date: string, plan: Plan | null) => {
  const slots = plan?.days.find((d) => d.date === date)?.slots;
  return MealType.options.flatMap((slot) => slots?.[slot] ?? []);
};

/** The food diary of one day. Every figure is computed from the week's meal entries. */
export function TodayPage({ targets = null }: Props) {
  // The browser's clock, so "today" changes at the owner's midnight.
  const now = new Date();
  const today = now.toLocaleDateString("en-CA"); // "2026-10-23"
  const time = now.toTimeString().slice(0, 5); // "16:10"
  const slotNow = slotAt(time);
  const number = useNumber();

  // `way`: the diary slides in from the left (-1) or the right (1).
  const [{ date, way }, setShown] = useState<{ date: string; way: -1 | 0 | 1 }>(
    { date: today, way: 0 },
  );
  const goTo = (next: string) => {
    if (next !== date) setShown({ date: next, way: next > date ? 1 : -1 });
  };
  const future = date > today;

  const isoWeek = isoWeekOf(date);
  const { data: plan, failed, reload } = useApi(`/api/plans/${isoWeek}`, Plan);
  // On a Monday, the day before is in another week.
  const dayBefore = addDays(date, -1);
  const weekBefore = isoWeekOf(dayBefore);
  const { data: planBefore } = useApi(
    weekBefore === isoWeek ? null : `/api/plans/${weekBefore}`,
    Plan,
  );
  const { data: frequent } = useApi(
    `/api/plans/frequent?date=${today}`,
    Entries,
  );
  const { data: ingredients } = useApi("/api/ingredients", Ingredients);
  const { data: recipes } = useApi("/api/recipes", Recipes);
  const { foods, recent } = foodsOf(
    ingredients ?? [],
    recipes ?? [],
    frequent ?? [],
  );

  const day = dayOf(entriesOf(date, plan));
  const before = {
    date: dayBefore,
    meals: dayOf(
      entriesOf(dayBefore, weekBefore === isoWeek ? plan : planBefore),
    ).meals,
  };

  const [focus, setFocus] = useState<MealType | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const diary = useDiary({ date, today, day, before }, (saved) => {
    reload();
    goTo(saved); // Undo goes back to the day it changes
  });
  const { saving, problem } = diary;

  function openDialog(next: Draft) {
    diary.clearProblem();
    setDraft(next);
  }
  const edit = (entry: MealEntry) =>
    openDialog({
      entry,
      slot: entry.slot,
      food: foods.find((f) => f.key === foodOf(entry).key) ?? foodOf(entry),
      amount: quantityOf(entry),
    });

  function follow(action: NonNullable<Advice["action"]>) {
    if ("entry" in action) {
      const { entry, servings } = action;
      if (servings)
        void diary.update(entry, foodOf(entry), servings, entry.slot);
      else void diary.remove(entry);
      return;
    }
    const food = foods.find((f) => f.key === `food-${action.ingredientId}`)!;
    void diary.add(food, action.quantity, slotNow);
  }

  // Ctrl K, / and the search button open the palette of the Shell.
  const { setPageCommands } = useContext(PaletteContext);
  useEffect(() => {
    setPageCommands((query) =>
      todayCommands(query, {
        foods,
        recent,
        slot: slotNow,
        number,
        onAdd: diary.add,
        onOpen: (food, amount, slot) => openDialog({ food, amount, slot }),
        actions: [
          {
            label: "Add food",
            detail: "Open the add dialog",
            icon: "add",
            shortcut: "N",
            run: () => openDialog({ slot: slotNow }),
          },
          ...(before.meals[0]!.entries.length
            ? [
                {
                  label: `Repeat ${whose(dayBefore, today)} breakfast`,
                  detail: "Copy it into this day",
                  icon: "repeat" as const,
                  run: () => diary.copyDayBefore("breakfast"),
                },
              ]
            : []),
          {
            label: "Go to today",
            detail: fullDate(today),
            icon: "calendar",
            shortcut: "T",
            run: () => goTo(today),
          },
          {
            label: "Previous day",
            detail: fullDate(dayBefore),
            icon: "prev",
            shortcut: "[",
            run: () => goTo(dayBefore),
          },
          {
            label: "Next day",
            detail: fullDate(addDays(date, 1)),
            icon: "next",
            shortcut: "]",
            run: () => goTo(addDays(date, 1)),
          },
        ],
      }),
    );
    return () => setPageCommands(null);
  });

  if (!plan)
    return (
      <main className={ui.page}>
        <h1>Today</h1>
        {failed ? (
          <div role="alert">
            <p>Couldn’t load your diary. Check the connection and try again.</p>
            <button
              type="button"
              className={`${ui.btn} ${ui.btnSoft}`}
              onClick={reload}
            >
              Retry
            </button>
          </div>
        ) : (
          <p role="status">Loading…</p>
        )}
      </main>
    );

  const week = plan.days.map((d) => ({
    ...dayOf(entriesOf(d.date, plan)),
    date: d.date,
  }));
  const nextId = nextMealId(day.entries, `${today}T${time}`);

  return (
    <>
      <main className={ui.page}>
        <TopBar
          date={date}
          today={today}
          week={week}
          targets={targets}
          onDate={goTo}
        />
        <div className={styles.content}>
          <Hero
            day={day}
            date={date}
            today={today}
            targets={targets}
            focus={focus}
            advice={
              targets &&
              adviceFor(day, targets, {
                date,
                today,
                slot: slotNow,
                foods: ingredients ?? [],
                number,
              })
            }
            saving={saving}
            onFollow={follow}
          />
          {problem && !draft && <p role="alert">{problem}</p>}
          <div className={styles.cols}>
            <Diary
              day={day}
              before={before}
              date={date}
              today={today}
              way={way}
              future={future}
              nextMeal={day.entries.find((e) => e.id === nextId)?.slot}
              saving={saving}
              touched={diary.touched}
              onFocusMeal={setFocus}
              onAdd={(slot = slotNow) => openDialog({ slot })}
              onCopyBefore={diary.copyDayBefore}
              onClear={diary.clear}
              onEdit={edit}
              onEat={diary.eat}
              onUneat={diary.uneat}
              onDuplicate={diary.duplicate}
              onMove={diary.move}
              onRemove={diary.remove}
            />
            <SideColumn
              date={date}
              today={today}
              week={week}
              targets={targets}
              before={before}
              slot={slotNow}
              frequent={frequent ?? []}
              saving={saving}
              onCopyBefore={diary.copyDayBefore}
              onRepeat={(entry) =>
                diary.add(foodOf(entry), quantityOf(entry), slotNow)
              }
              onDate={goTo}
            />
          </div>
        </div>
        <button
          type="button"
          className={styles.fab}
          aria-keyshortcuts="N"
          onClick={() => openDialog({ slot: slotNow })}
        >
          <Icon name="add" />
          <span className={styles.fabText} aria-hidden="true">
            Add food
          </span>
          <span className={ui.srOnly}>Add food</span>
          <kbd className={ui.kbd} aria-hidden="true">
            N
          </kbd>
        </button>
      </main>
      {draft && (
        <EntryDialog
          draft={draft}
          foods={foods}
          recent={recent}
          when={`${dayName(date, today)} · ${fullDate(date)}`}
          day={day}
          future={future}
          targets={targets}
          saving={saving}
          problem={problem}
          onClose={() => setDraft(null)}
          onRemove={async (entry) => {
            if (await diary.remove(entry)) setDraft(null);
          }}
          onSave={async (food, amount, slot) => {
            const { entry } = draft;
            const saved = await (entry
              ? diary.update(entry, food, amount, slot)
              : diary.add(food, amount, slot));
            if (saved) setDraft(null);
          }}
        />
      )}
      <Toasts toasts={diary.toasts} onClose={diary.closeToast} />
    </>
  );
}
