// SPEC-004 US-1 to US-3: today's totals, the meals with check-off and the week trend.
// The page fetches and mutates; every tick or untick refetches the day and the week.
import {
  type MealEntry,
  MealType,
  type Plan,
  isoWeekOf,
  mealReference,
  nextMealId,
  weekDays,
} from "@nutrigo/shared";
import { useEffect, useState } from "react";
import { Card } from "../design-system/atoms/Card/index.ts";
import { PageHeader } from "../design-system/molecules/PageHeader/index.ts";
import { Button } from "../design-system/atoms/Button/index.ts";
import { MealItem } from "../design-system/molecules/MealItem/index.ts";
import { ServingsPrompt } from "../design-system/molecules/ServingsPrompt/index.ts";
import { WeekNav } from "../design-system/molecules/WeekNav/index.ts";
import { RecipePicker } from "../design-system/organisms/RecipePicker/index.ts";
import { MealActionsMenu } from "../design-system/organisms/MealActionsMenu/index.ts";
import { CaloriesCard } from "../design-system/organisms/CaloriesCard/index.ts";
import {
  ColumnChart,
  type ChartDay,
} from "../design-system/organisms/ColumnChart/index.ts";
import styles from "./TodayPage.module.css";
import { useFoodChoices } from "./use-food-choices.ts";

type Macros = { kcal: number; carbs: number; protein: number; fat: number };
type Goal = { eaten: number; target: number | null };
type Day = {
  target: number | null;
  planned: Macros;
  eaten: Macros;
  macros: { carbs: Goal; protein: Goal; fat: Goal };
  projected?: number;
  remaining?: Macros;
};
type Week = {
  days: { date: string; planned: Macros; eaten: Macros; remaining?: Macros }[];
  target: number | null;
};

const SAVE_ERROR =
  "Couldn’t save the change. Check the connection and try again.";
const weekday = (date: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${date}T00:00:00Z`));

async function get<T>(url: string, signal: AbortSignal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error();
  return (await res.json()) as T;
}

export function TodayPage() {
  // The browser's local clock, so "today" changes at the owner's midnight.
  const now = new Date();
  const today = now.toLocaleDateString("en-CA");
  const [pickedDate, setPickedDate] = useState<string>();
  const date = pickedDate ?? today;
  const isoWeek = isoWeekOf(date);
  const [data, setData] = useState<{ day: Day; week: Week; plan: Plan } | null>(
    null,
  );
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [asking, setAsking] = useState<MealEntry | null>(null);
  const [editing, setEditing] = useState<MealEntry | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const ingredients = useFoodChoices(adding, query);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError(false);
    Promise.all([
      get<Day>(`/api/nutrition/day/${date}`, signal),
      get<Week>(`/api/nutrition/week/${isoWeek}`, signal),
      get<Plan>(`/api/plans/${isoWeek}`, signal),
    ])
      .then(([day, week, plan]) => {
        // A reply of the wrong shape is a failed load, not a crash.
        if (!day?.macros || !week?.days || !plan?.days) throw new Error();
        setData({ day, week, plan });
      })
      .catch(() => {
        if (!signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [date, isoWeek, attempt]);

  async function update(
    method: "POST" | "DELETE" | "PATCH",
    suffix: string,
    body?: unknown,
  ) {
    setSaving(true);
    setProblem(null);
    try {
      const res = await fetch(`/api/plans/${isoWeek}/entries${suffix}`, {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      setAsking(null);
      setEditing(null);
      setAdding(false);
      setAttempt((n) => n + 1);
    } catch {
      setProblem(SAVE_ERROR);
    } finally {
      setSaving(false);
    }
  }
  function openPicker() {
    setQuery("");
    setProblem(null);
    setAdding(true);
  }
  const change = (method: "POST" | "DELETE", id: number, body?: unknown) =>
    update(method, `/${id}/eaten`, body);
  function go(day: string) {
    if (day === date) return;
    setData(null);
    setPickedDate(day);
  }
  const shifted = (days: number) =>
    new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000)
      .toISOString()
      .slice(0, 10);

  if (!data) {
    return (
      <main>
        <PageHeader title="Today" />
        {error ? (
          <div role="alert" className={styles.alert}>
            <p>Couldn’t load today. Check the connection and try again.</p>
            <Button onClick={() => setAttempt((n) => n + 1)}>Retry</Button>
          </div>
        ) : (
          <p aria-busy="true">Loading…</p>
        )}
      </main>
    );
  }

  const { day, week, plan } = data;
  const slots: Partial<Plan["days"][number]["slots"]> =
    plan.days.find((d) => d.date === date)?.slots ?? {};
  const entries = MealType.options.flatMap((s) => slots[s] ?? []);
  // The next meal comes from the browser clock, like "today" (same pure function as the API).
  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  const next = nextMealId(entries, localNow);
  const kcalOf = (e: MealEntry) =>
    Math.round(
      e.kcalPerServing *
        (e.eatenAt ? (e.eatenServings ?? e.servings) : e.servings),
    );
  const { carbs, protein, fat } = day.macros;
  const chart: ChartDay[] = week.days.map((d) => {
    // Browser clock, like everything else on this page (the API judges by its own).
    const past = d.date < today;
    const eatenKcal = Math.round(d.eaten.kcal);
    const remaining = past
      ? 0
      : Math.round(
          d.remaining?.kcal ?? Math.max(0, d.planned.kcal - d.eaten.kcal),
        );
    const kcal = eatenKcal + remaining;
    return {
      day: weekday(d.date),
      kcal,
      eatenKcal,
      status: kcal === 0 ? "none" : remaining ? "planned" : "eaten",
    };
  });

  return (
    <main>
      <PageHeader
        title="Today"
        subtitle={new Intl.DateTimeFormat("en-US", {
          dateStyle: "full",
          timeZone: "UTC",
        }).format(new Date(`${date}T00:00:00Z`))}
      >
        <WeekNav
          period="day"
          label={weekday(date)}
          isCurrentWeek={date === today}
          onPrevious={() => go(shifted(-1))}
          onNext={() => go(shifted(1))}
          onToday={() => go(today)}
        />
        <div
          className={styles.weekStrip}
          role="group"
          aria-label="Days this week"
        >
          {weekDays(isoWeek).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={date === value}
              onClick={() => go(value)}
            >
              <span>{weekday(value)}</span>
              <b>{Number(value.slice(-2))}</b>
            </button>
          ))}
        </div>
        <Button variant="ghost" icon="search" onClick={openPicker}>
          Search foods and recipes
        </Button>
      </PageHeader>
      <CaloriesCard
        overview
        kcal={Math.round(day.eaten.kcal)}
        target={day.target ?? 0}
        planned={Math.round(day.planned.kcal)}
        remaining={day.remaining}
        projected={
          day.projected === undefined ? undefined : Math.round(day.projected)
        }
        macros={{
          carbs: Math.round(carbs.eaten),
          protein: Math.round(protein.eaten),
          fat: Math.round(fat.eaten),
        }}
        targets={{
          carbs: carbs.target ?? 0,
          protein: protein.target ?? 0,
          fat: fat.target ?? 0,
        }}
      />
      <div className={styles.layout}>
        <section className={styles.meals} aria-labelledby="meals-title">
          <div className={styles.sectionHeader}>
            <div>
              <h2 id="meals-title">Food diary</h2>
              <p>
                {entries.length} {entries.length === 1 ? "entry" : "entries"} ·{" "}
                {Math.round(day.eaten.kcal)} kcal eaten
              </p>
            </div>
            <Button icon="add" aria-keyshortcuts="N" onClick={openPicker}>
              Add food
            </Button>
          </div>
          {problem && (
            <p role="alert" className={styles.alert}>
              {problem}
            </p>
          )}
          {asking && (
            <ServingsPrompt
              key={asking.id}
              title={asking.recipeName}
              planned={asking.servings}
              kcalPerServing={Math.round(asking.kcalPerServing)}
              onSave={(servings) => change("POST", asking.id, { servings })}
              onCancel={() => setAsking(null)}
            />
          )}
          {entries.length === 0 ? (
            <p>
              Nothing planned today. <a href={`/plan/${isoWeek}`}>Plan meals</a>
            </p>
          ) : (
            MealType.options.flatMap((slot) => {
              const group = slots[slot] ?? [];
              if (!group.length) return [];
              const title = slot.slice(0, 1).toUpperCase() + slot.slice(1);
              return (
                <div key={slot} className={styles.diaryGroup}>
                  <Card title={title} headingLevel={3}>
                    <span className={styles.groupTotal}>
                      {group.reduce((sum, e) => sum + kcalOf(e), 0)} kcal
                    </span>
                    <ul className={styles.list}>
                      {group.map((e) => (
                        <li key={e.id}>
                          <MealItem
                            grouped
                            name={e.recipeName}
                            mealType={e.slot}
                            kcal={kcalOf(e)}
                            servings={e.servings}
                            grams={Boolean(e.ingredientId)}
                            eatenServings={e.eatenServings ?? undefined}
                            eaten={!!e.eatenAt}
                            next={e.id === next}
                            disabled={saving || date > today}
                            photo={null}
                            mosaic={[]}
                            onToggle={(eaten) =>
                              eaten
                                ? e.ingredientId
                                  ? change("POST", e.id)
                                  : setAsking(e)
                                : change("DELETE", e.id)
                            }
                            onActions={() => {
                              if (saving) return;
                              setProblem(null);
                              setEditing(e);
                            }}
                          />
                        </li>
                      ))}
                    </ul>
                  </Card>
                </div>
              );
            })
          )}
        </section>
        <aside className={styles.trend} aria-label="Week and quick add">
          {week.target ? (
            <Card title="This week">
              <ColumnChart days={chart} target={week.target} />
            </Card>
          ) : null}
          <Card title="Quick add">
            <Button variant="ghost" icon="add" onClick={openPicker}>
              Open food picker
            </Button>
          </Card>
        </aside>
      </div>
      <RecipePicker
        open={adding}
        heading={`Add food · ${date}`}
        includeFoods
        chooseSlot
        recipes={ingredients ?? []}
        loading={ingredients === null}
        query={query}
        onQueryChange={setQuery}
        saving={saving}
        error={adding ? problem : null}
        onClose={() => setAdding(false)}
        onPick={(item, quantity, slot) =>
          update("POST", "", {
            date,
            slot: slot ?? item.mealType,
            logged: true,
            ...(item.ingredient
              ? { ingredientId: item.id, quantity }
              : { recipeId: item.id, servings: quantity }),
          })
        }
      />
      {editing && (
        <MealActionsMenu
          open
          title={editing.recipeName}
          servings={editing.servings}
          grams={Boolean(editing.ingredientId)}
          date={editing.date}
          slot={editing.slot}
          days={weekDays(isoWeek).map((value) => ({
            date: value,
            label: `${weekday(value)} ${value.slice(-2)}`,
          }))}
          error={problem}
          saving={saving}
          onClose={() => setEditing(null)}
          onServings={(servings) =>
            editing.eatenAt
              ? change(
                  "POST",
                  editing.id,
                  editing.ingredientId ? { quantity: servings } : { servings },
                )
              : update("PATCH", `/${editing.id}`, { servings })
          }
          onMove={(date, slot) =>
            update("PATCH", `/${editing.id}`, { date, slot })
          }
          onDuplicate={(date, slot) =>
            update("POST", "", {
              date,
              slot,
              logged: true,
              ...mealReference(editing),
            })
          }
          onRemove={() => update("DELETE", `/${editing.id}`)}
        />
      )}
    </main>
  );
}
