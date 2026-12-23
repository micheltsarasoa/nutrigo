import { type Locale, Targets } from "@nutrigo/shared";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import {
  CurrentGroceries,
  GroceriesPage,
} from "./pages/groceries/GroceriesPage.tsx";
import { FridgePage } from "./pages/fridge/FridgePage.tsx";
import { IngredientsPage } from "./pages/ingredients/IngredientsPage.tsx";
import { CurrentPlan, PlanPage } from "./pages/plan/PlanPage.tsx";
import { RecipesPage } from "./pages/recipes/RecipesPage.tsx";
import { TodayPage } from "./pages/today/TodayPage.tsx";
import { TargetsPage } from "./pages/settings/TargetsPage.tsx";
import { Shell } from "./shell/Shell.tsx";
import { LocaleProvider } from "./locale.tsx";
import type { Section } from "./pages/settings/SettingsDialog.tsx";
import { navigate } from "./router.ts";
import { useLocaleSetting } from "./use-settings.ts";

// Dev and preview builds only (ADR-0006). In production this is a constant false,
// so the bundler drops the playground chunk entirely.
const PlaygroundPage =
  import.meta.env.DEV || import.meta.env.VITE_PLAYGROUND === "true"
    ? lazy(() => import("./playground/playground-page.tsx"))
    : null;

type Context = {
  wide: boolean;
  targets?: Targets | null;
  setTargets: (targets: Targets | null) => void;
  settingsAt: Section | null;
  setSettingsAt: (section: Section | null) => void;
  setLocale: (locale: Locale) => void;
};
type Route = {
  path: RegExp;
  /** The sidebar entry marked as current. */
  nav: string;
  /** `id` is the path's first group. A `key` resets the page when the id changes. */
  page: (id: string | undefined, context: Context) => ReactNode;
};

// The first match wins. Weeks look like 2026-W40.
const ROUTES: Route[] = [
  {
    path: /^\/$/,
    nav: "/",
    page: (_, { targets }) => <TodayPage targets={targets} />,
  },
  {
    path: /^\/plan(?:\/(\d{4}-W\d{2}))?$/,
    nav: "/plan",
    page: (week, { targets }) =>
      week ? <PlanPage isoWeek={week} targets={targets} /> : <CurrentPlan />,
  },
  {
    // "/12" is open over the library, "/12/edit" and "/new" are in the editor.
    path: /^\/recipes(\/new|\/\d+(?:\/edit)?)?$/,
    nav: "/recipes",
    page: (at = "", { targets }) => (
      <RecipesPage
        id={parseInt(at.slice(1)) || null}
        isEditing={/new|edit/.test(at)}
        targets={targets}
      />
    ),
  },
  {
    // "/12" is open over the table.
    path: /^\/ingredients(\/new|\/import|\/\d+(?:\/edit)?)?$/,
    nav: "/ingredients",
    page: (at = "", { targets }) => (
      <IngredientsPage
        id={parseInt(at.slice(1)) || null}
        dialog={
          /import/.test(at) ? "import" : /new|edit/.test(at) ? "editor" : null
        }
        targets={targets}
      />
    ),
  },
  {
    path: /^\/fridge(?:\/(\d{4}-W\d{2}))?$/,
    nav: "/fridge",
    page: (week) => <FridgePage isoWeek={week} />,
  },
  {
    path: /^\/groceries(?:\/(\d{4}-W\d{2}))?$/,
    nav: "/groceries",
    page: (week, { wide }) =>
      week ? (
        <GroceriesPage key={week} isoWeek={week} wide={wide} />
      ) : (
        <CurrentGroceries />
      ),
  },
  {
    path: /^\/targets$/,
    nav: "/targets",
    page: (_, { setTargets, ...settings }) => (
      <TargetsPage
        onTargetsChange={setTargets}
        onLocale={settings.setLocale}
        settingsAt={settings.settingsAt}
        onSettings={settings.setSettingsAt}
      />
    ),
  },
];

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
  const [locale, setLocale] = useLocaleSetting();
  /** The Settings window belongs to its page: from another one, the page opens first. */
  const [settingsAt, setSettingsAt] = useState<Section | null>(null);
  const [targets, setTargets] = useState<Targets | null>();
  useEffect(() => {
    void fetch("/api/targets")
      .then(async (res) => {
        if (res.ok) setTargets(Targets.nullable().parse(await res.json()));
      })
      .catch(() => {}); // the sidebar card stays hidden
  }, []);

  const route = ROUTES.find((r) => r.path.test(path));
  const id = route?.path.exec(path)?.[1];
  // Back closes it with its page.
  useEffect(() => {
    if (route?.nav !== "/targets") setSettingsAt(null);
  }, [route?.nav]);
  const context = {
    wide,
    targets,
    setTargets,
    settingsAt,
    setSettingsAt,
    setLocale,
  };
  return (
    <LocaleProvider value={locale ?? null}>
      <Shell
        current={route?.nav}
        targets={targets}
        onSettings={() => {
          if (route?.nav !== "/targets") navigate("/targets");
          setSettingsAt("display");
        }}
      >
        {route ? route.page(id, context) : <NotFound />}
      </Shell>
    </LocaleProvider>
  );
}

export function NotFound() {
  return (
    <main>
      <h1>Page not found</h1>
    </main>
  );
}
