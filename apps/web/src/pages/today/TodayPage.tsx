import {
  Ingredient,
  MealEntry,
  MealType,
  type Macros,
  Plan,
  type Targets,
  isoWeekOf,
  mealReference,
  nextMealId,
  slotAt,
} from "@nutrigo/shared";
import { useState } from "react";
import { Icon } from "../../design-system/atoms/Icon/index.ts";
import { MealActionsMenu } from "../../design-system/organisms/MealActionsMenu/index.ts";
import { RecipePicker } from "../../design-system/organisms/RecipePicker/index.ts";
import { useNumber } from "../../locale.tsx";
import ui from "../../shell/ui.module.css";
import { useFoodChoices } from "../use-food-choices.ts";
import { type Advice, adviceFor } from "./advice.ts";
import { addDays, fullDate } from "./dates.ts";
import { dayOf, type Meal, quantityOf } from "./day.ts";
import { Diary } from "./Diary.tsx";
import { Hero } from "./Hero.tsx";
import { SideColumn } from "./SideColumn.tsx";
import styles from "./TodayPage.module.css";
import { TopBar } from "./TopBar.tsx";
import { useApi } from "./use-api.ts";

const Entries = MealEntry.array();
const Ingredients = Ingredient.array();

export type WeekDay = { date: string; eaten: Macros; planned: Macros };
export type DayBefore = { date: string; meals: Meal[] };

type Props = {
  /** Null when no goal is saved, undefined while loading. */
  targets?: Targets | null;
};

/** The food diary of one day. Every figure is computed from the week's meal entries. */
export function TodayPage({ targets = null }: Props) {
  // The browser's clock, so "today" changes at the owner's midnight.
  const now = new Date();
  const today = now.toLocaleDateString("en-CA"); // "2026-10-23"
  const time = now.toTimeString().slice(0, 5); // "16:10"

  const slotNow = slotAt(time);

  const [date, setDate] = useState(today);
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
  const { data: foods } = useApi("/api/ingredients", Ingredients);
  const number = useNumber();

  const [focus, setFocus] = useState<MealType | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const choices = useFoodChoices(adding, query);
  const [editing, setEditing] = useState<MealEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /** Sends the changes one after the other, then reloads the week. */
  async function save(...changes: Change[]) {
    setSaving(true);
    setProblem(null);
    try {
      for (const { method, path = "/entries", body } of changes) {
        const res = await fetch(`/api/plans/${isoWeek}${path}`, {
          method,
          headers: { "content-type": "application/json" },
          body: body && JSON.stringify(body),
        });
        if (!res.ok) throw new Error();
      }
      setAdding(false);
      setEditing(null);
    } catch {
      setProblem(
        "Couldn’t save the change. Check the connection and try again.",
      );
    } finally {
      setSaving(false);
      reload();
    }
  }
  const eat = (entry: MealEntry, body?: object): Change => ({
    method: "POST",
    path: `/entries/${entry.id}/eaten`,
    body,
  });
  const copyOf = (entry: MealEntry, date: string, slot: MealType): Change => ({
    method: "POST",
    body: {
      date,
      slot,
      logged: true,
      ...mealReference({ ...entry, servings: quantityOf(entry) }),
    },
  });
  const copyDayBefore = (slot: MealType) =>
    save({
      method: "POST",
      path: "/copy-meal",
      body: { from: dayBefore, date, slot },
    });
  function follow(action: NonNullable<Advice["action"]>) {
    if ("ingredientId" in action) {
      const { ingredientId, quantity } = action;
      void save({
        method: "POST",
        body: { date, slot: slotNow, logged: true, ingredientId, quantity },
      });
    } else if (action.servings)
      void save({
        method: "PATCH",
        path: `/entries/${action.entry.id}`,
        body: { servings: action.servings },
      });
    else edit(action.entry); // until step 4, deleting happens in the edit dialog
  }
  function edit(entry: MealEntry) {
    setProblem(null);
    setEditing(entry);
  }
  function openPicker() {
    setQuery("");
    setProblem(null);
    setAdding(true);
  }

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

  const entriesOf = (wanted: string, from: Plan | null = plan) => {
    const slots = from?.days.find((d) => d.date === wanted)?.slots;
    return MealType.options.flatMap((slot) => slots?.[slot] ?? []);
  };
  const day = dayOf(entriesOf(date));
  const week = plan.days.map((d) => ({
    ...dayOf(entriesOf(d.date)),
    date: d.date,
  }));
  const before = {
    date: dayBefore,
    meals: dayOf(
      entriesOf(dayBefore, weekBefore === isoWeek ? plan : planBefore),
    ).meals,
  };
  const nextId = nextMealId(day.entries, `${today}T${time}`);

  return (
    <>
      <main className={ui.page}>
        <TopBar
          date={date}
          today={today}
          week={week}
          targets={targets}
          onDate={setDate}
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
                foods: foods ?? [],
                number,
              })
            }
            saving={saving}
            onFollow={follow}
          />
          {problem && !adding && !editing && <p role="alert">{problem}</p>}
          <div className={styles.cols}>
            <Diary
              day={day}
              before={before}
              today={today}
              saving={saving}
              onCopyBefore={copyDayBefore}
              future={date > today}
              nextMeal={day.entries.find((e) => e.id === nextId)?.slot}
              onFocusMeal={setFocus}
              onAdd={openPicker}
              onEdit={edit}
              onEat={(entries) => save(...entries.map((e) => eat(e)))}
              onUneat={(e) =>
                save({ method: "DELETE", path: `/entries/${e.id}/eaten` })
              }
              onDuplicate={(e) => save(copyOf(e, e.date, e.slot))}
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
              onCopyBefore={copyDayBefore}
              onRepeat={(entry) => save(copyOf(entry, date, slotNow))}
              onDate={setDate}
            />
          </div>
        </div>
        <button
          type="button"
          className={styles.fab}
          aria-keyshortcuts="N"
          onClick={openPicker}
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
      {/* The prototype's own dialogs replace these two in step 4. */}
      <RecipePicker
        open={adding}
        heading={`Add food · ${fullDate(date)}`}
        includeFoods
        chooseSlot
        recipes={choices ?? []}
        loading={choices === null}
        query={query}
        onQueryChange={setQuery}
        saving={saving}
        error={problem}
        onClose={() => setAdding(false)}
        onPick={(item, quantity, slot = item.mealType) =>
          save({
            method: "POST",
            body: {
              date,
              slot,
              logged: true,
              ...(item.ingredient
                ? { ingredientId: item.id, quantity }
                : { recipeId: item.id, servings: quantity }),
            },
          })
        }
      />
      {editing && (
        <MealActionsMenu
          open
          title={editing.recipeName}
          servings={editing.servings}
          grams={Boolean(editing.ingredientId)}
          halves
          date={editing.date}
          slot={editing.slot}
          days={week.map((d) => ({
            date: d.date,
            label: fullDate(d.date).slice(0, 6),
          }))}
          error={problem}
          saving={saving}
          onClose={() => setEditing(null)}
          onServings={(amount) =>
            save(
              editing.eatenAt
                ? eat(
                    editing,
                    editing.ingredientId
                      ? { quantity: amount }
                      : { servings: amount },
                  )
                : {
                    method: "PATCH",
                    path: `/entries/${editing.id}`,
                    body: { servings: amount },
                  },
            )
          }
          onMove={(date, slot) =>
            save({
              method: "PATCH",
              path: `/entries/${editing.id}`,
              body: { date, slot },
            })
          }
          onDuplicate={(date, slot) => save(copyOf(editing, date, slot))}
          onRemove={() =>
            save({ method: "DELETE", path: `/entries/${editing.id}` })
          }
        />
      )}
    </>
  );
}

type Change = {
  method: "POST" | "PATCH" | "DELETE";
  path?: string;
  body?: object;
};
