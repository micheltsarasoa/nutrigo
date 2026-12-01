import { lazy, Suspense } from "react";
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

// Dev and preview builds only (ADR-0006). In production this is a constant false,
// so the bundler drops the playground chunk entirely.
const PlaygroundPage =
  import.meta.env.DEV || import.meta.env.VITE_PLAYGROUND === "true"
    ? lazy(() => import("./playground/playground-page.tsx"))
    : null;

// frontend.md §6. Plan and Groceries take an optional ISO week (2026-W40).
const NAV: NavItem[] = [
  { href: "/", icon: "dashboard", label: "Today" },
  { href: "/plan", icon: "calendar", label: "Plan" },
  { href: "/recipes", icon: "menu", label: "Recipes" },
  { href: "/ingredients", icon: "carbs", label: "Ingredients" },
  { href: "/groceries", icon: "items", label: "Groceries" },
  { href: "/targets", icon: "time", label: "Targets" },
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
        items={wide ? NAV : NAV.filter(({ href }) => href !== "/ingredients")}
        current={
          isIngredients
            ? wide
              ? path
              : "/recipes"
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
          <PlanPage key={plan[1]} isoWeek={plan[1]} />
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
          <TargetsPage />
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
