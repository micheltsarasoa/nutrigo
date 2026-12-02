import { Targets } from "@nutrigo/shared";
import { lazy, Suspense, useEffect, useState } from "react";
import { Card } from "./design-system/atoms/Card/index.ts";
import { Pill } from "./design-system/atoms/Pill/index.ts";
import { Segmented } from "./design-system/atoms/Segmented/index.ts";
import type { NavItem } from "./design-system/organisms/AppShell/index.ts";
import { Workspace } from "./design-system/templates/Workspace/Workspace.tsx";
import { SettingsDialog } from "./design-system/organisms/SettingsDialog/index.ts";
import { GroceriesPage } from "./pages/GroceriesPage.tsx";
import { GroceryInsightsPage } from "./pages/GroceryInsightsPage.tsx";
import { IngredientsPage } from "./pages/IngredientsPage.tsx";
import { PlanPage } from "./pages/PlanPage.tsx";
import { RecipeEditPage } from "./pages/RecipeEditPage.tsx";
import { RecipePage } from "./pages/RecipePage.tsx";
import { RecipesPage } from "./pages/RecipesPage.tsx";
import { TodayPage } from "./pages/TodayPage.tsx";
import { TargetsPage } from "./pages/TargetsPage.tsx";
import { LocaleProvider } from "./locale.tsx";
import { useSettings } from "./use-settings.ts";
import { navigate } from "./router.ts";
import { useTheme, type Theme } from "./theme.ts";
import styles from "./app.module.css";

// Dev and preview builds only (ADR-0006). In production this is a constant false,
// so the bundler drops the playground chunk entirely.
const PlaygroundPage =
  import.meta.env.DEV || import.meta.env.VITE_PLAYGROUND === "true"
    ? lazy(() => import("./playground/playground-page.tsx"))
    : null;

// frontend.md §6. Plan and Groceries take an optional ISO week (2026-W40).
const NAV: NavItem[] = [
  { href: "/", icon: "dashboard", label: "Today" },
  { href: "/plan", icon: "calendar", label: "Meal plan" },
  { href: "/recipes", icon: "menu", label: "Recipes" },
  { href: "/ingredients", icon: "carbs", label: "Ingredients" },
  { href: "/groceries", icon: "items", label: "Groceries" },
  { href: "/targets", icon: "settings", label: "Targets & settings" },
];
const THEMES: readonly {
  value: Theme;
  label: string;
  icon: "system" | "sun" | "moon";
}[] = [
  { value: "auto", label: "Match system", icon: "system" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
];
const ROUTES: [RegExp, string][] = [
  [/^\/$/, "Today"],
  [/^\/recipes$/, "Recipes"],
  [/^\/plan(\/\d{4}-W\d{2})?$/, "Plan"],
  [/^\/groceries(\/\d{4}-W\d{2})?(\/insights)?$/, "Groceries"],
  [/^\/targets$/, "Targets"],
];
// SPEC-002: ingredients and single recipes live under the Recipes tab.
const INGREDIENTS_PATH = /^\/ingredients(\/new|\/\d+)?$/;
const RECIPE_EDIT_PATH = /^\/recipes\/(?:new|(\d+)\/edit)$/;
const RECIPE_PATH = /^\/recipes\/(\d+)$/;
const PLAN_PATH = /^\/plan(?:\/(\d{4}-W\d{2}))?$/;
const INSIGHTS_PATH = /^\/groceries\/(\d{4}-W\d{2})\/insights$/;
const GROCERIES_PATH = /^\/groceries(?:\/(\d{4}-W\d{2}))?$/;

/** `wide`: the viewport is at least --breakpoint-desktop (1200 px). */
export function App({ path, wide }: { path: string; wide: boolean }) {
  if (path.startsWith("/playground")) {
    return PlaygroundPage ? (
      <Suspense>
        <PlaygroundPage path={path} />
      </Suspense>
    ) : (
      <NotFound />
    );
  }
  return <ProductApp path={path} wide={wide} />;
}

function ProductApp({ path, wide }: { path: string; wide: boolean }) {
  const { locale, shellProps, dialogProps } = useSettings();
  const { theme, setTheme } = useTheme();
  const [targets, setTargets] = useState<Targets | null>();
  useEffect(() => {
    const controller = new AbortController();
    if (wide)
      void fetch("/api/targets", { signal: controller.signal })
        .then(async (res) => {
          if (res.ok) setTargets(Targets.nullable().parse(await res.json()));
        })
        .catch(() => {});
    return () => controller.abort();
  }, [wide]);
  const isIngredients = INGREDIENTS_PATH.test(path);
  const recipeEdit = RECIPE_EDIT_PATH.exec(path);
  const recipe = RECIPE_PATH.exec(path);
  const plan = PLAN_PATH.exec(path);
  const insights = INSIGHTS_PATH.exec(path);
  const groceries = GROCERIES_PATH.exec(path);
  const title = ROUTES.find(([pattern]) => pattern.test(path))?.[1];
  // On a not-found page no tab is current, even under /recipes/…
  return (
    <LocaleProvider value={locale ?? null}>
      <Workspace
        items={NAV}
        current={
          isIngredients
            ? path
            : recipeEdit || recipe
              ? "/recipes"
              : title
                ? path
                : ""
        }
        commands={[
          ...NAV.map(({ href, label }) => ({
            id: href,
            label,
            detail: "Open page",
            run: () => navigate(href),
          })),
          {
            id: "new-recipe",
            label: "New recipe",
            run: () => navigate("/recipes/new"),
          },
          {
            id: "new-ingredient",
            label: "New ingredient",
            run: () => navigate("/ingredients/new"),
          },
          {
            id: "import",
            label: "Import an ingredient",
            run: () => navigate("/ingredients/new#import"),
          },
        ]}
        layout={wide ? "sidebar" : "tabs"}
        sidebarDetails={
          <>
            {targets !== undefined && (
              <div className={styles.targetSummary}>
                <Card title="Saved daily targets">
                  {targets ? (
                    <>
                      <p className={styles.targetValue}>
                        {new Intl.NumberFormat(locale).format(targets.kcal)}{" "}
                        <small>kcal</small>
                      </p>
                      <div className={styles.targetMacros}>
                        {targets.carbs != null && (
                          <Pill variant="yellow">{targets.carbs} g carbs</Pill>
                        )}
                        {targets.protein != null && (
                          <Pill variant="orange">
                            {targets.protein} g protein
                          </Pill>
                        )}
                        {targets.fat != null && (
                          <Pill variant="grey">{targets.fat} g fat</Pill>
                        )}
                      </div>
                    </>
                  ) : (
                    <a href="/targets">Set daily targets</a>
                  )}
                </Card>
              </div>
            )}
            <Segmented
              label="Theme"
              options={THEMES}
              value={theme}
              onChange={setTheme}
            />
          </>
        }
        {...shellProps}
      >
        {isIngredients ? (
          <IngredientsPage path={path} />
        ) : recipeEdit ? (
          <RecipeEditPage key={path} id={recipeEdit[1]} />
        ) : recipe ? (
          <RecipePage key={path} id={recipe[1]!} />
        ) : path === "/recipes" ? (
          <RecipesPage />
        ) : plan ? (
          <PlanPage key={plan[1]} isoWeek={plan[1]} target={targets?.kcal} />
        ) : insights ? (
          <GroceryInsightsPage isoWeek={insights[1]!} />
        ) : groceries ? (
          <GroceriesPage
            key={groceries[1]}
            isoWeek={groceries[1]}
            wide={wide}
          />
        ) : path === "/" ? (
          <TodayPage />
        ) : path === "/targets" ? (
          <TargetsPage onTargetsChange={setTargets} />
        ) : title ? (
          <Placeholder title={title} />
        ) : (
          <NotFound />
        )}
      </Workspace>
      <SettingsDialog {...dialogProps} />
    </LocaleProvider>
  );
}

// Each page replaces its placeholder when its feature lands.
function Placeholder({ title }: { title: string }) {
  return (
    <main>
      <h1>{title}</h1>
    </main>
  );
}

export function NotFound() {
  return <Placeholder title="Page not found" />;
}
