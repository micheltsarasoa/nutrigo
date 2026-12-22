# Frontend architecture

React, TypeScript and Vite serve a PWA. The v1.0 proposals cover the six desktop layouts and the phone grocery workflow (SPEC-009).

## 1. Folder structure

```
apps/web/src/
├── design-system/
│   ├── tokens.css          CSS custom properties generated from the Claude Design export
│   ├── atoms/              Button, Input, Icon, Tag, NumberField, …
│   ├── molecules/          MacroBadge, IngredientRow, SearchField, …
│   ├── organisms/          SearchPicker, NutritionPlot, GroceryPreview, …
│   └── templates/          Workspace, shared by the product routes
├── pages/                  Route-level screens (MealPlanPage, RecipesPage, …)
├── playground/             /playground route: one demo per component (dev + preview builds only)
├── api/                    Typed fetch wrappers built on the shared Zod schemas
├── lib/                    Tiny helpers (no business rules; those live in packages/shared)
└── app.tsx                 Route matching + layout
```

There's no `sw.ts`. `vite-plugin-pwa` generates the manifest and `dist/sw.js` at build time from `vite.config.ts`, and the icons live in `apps/web/public/` (ADR-0012).

Each component lives in its own folder:

```
atoms/Button/
├── Button.tsx
├── Button.test.tsx         written FIRST
├── Button.playground.tsx   every variant and state, registered in /playground
└── index.ts
```

## 2. Atomic levels

Build the page first and extract a block when a second page needs it (ADR-0018). ESLint's `no-restricted-imports` rule keeps atoms, molecules, organisms and templates independent of higher levels.

```mermaid
flowchart BT
    tokens[tokens.css] --> atoms
    atoms --> molecules
    molecules --> organisms
    organisms --> templates
    templates --> pages
```

| Level | Definition | Example (NutriGo) | May use state/data? |
|---|---|---|---|
| Atom | One HTML element with styling, no domain meaning | `Button`, `Input`, `Chip` | Local UI state only |
| Molecule | A few atoms with one small purpose | `MacroBadge` (label, value, bar), `IngredientRow` | Props only |
| Organism | A self-contained section of a screen, and may know domain types | `RecipeCard`, `DayColumn`, `MacroChart` | Props only; no fetching |
| Template | Layout and shared interactions for multiple routes | `Workspace` composes `AppShell` and `SearchPicker` | Local UI state and props |
| Page | A route that fetches data and composes the design system | `PlanPage` | Data fetching and mutations |

Pages and app-level hooks load data. Design-system blocks take data and actions through props. The playground exercises atoms, molecules and organisms with fixtures.

## 3. Component lifecycle

Every component goes through these states, which are tracked by labels on its GitHub issue.

```mermaid
stateDiagram-v2
    [*] --> Specified: issue from template "Component"
    Specified --> TestWritten: failing test committed
    TestWritten --> InPlayground: component + playground demo
    InPlayground --> AwaitingValidation: label awaiting-validation
    AwaitingValidation --> InPlayground: owner requests changes
    AwaitingValidation --> Approved: owner adds design-approved
    Approved --> Integrated: used in a higher level or page
    Integrated --> [*]
```

## 4. The /playground route

- URL: `/playground` (index) → `/playground/<level>/<name>`.
- It's on in the dev server and in **preview** builds (`vite build --mode playground`, which reads `apps/web/.env.playground`: `VITE_PLAYGROUND=true`). `npm run build` makes both `dist/` (production) and `dist-playground/` (preview). In production the check is a constant `false`, so the playground chunk isn't even in the bundle, and `/playground` shows "Page not found" (SPEC-001 AC-4).
- Each `*.playground.tsx` exports `{ title, level, states: Record<string, ReactNode> }`, and the index page discovers them with `import.meta.glob`. There's no registry to maintain by hand.
- It shows every state: default, hover/focus, disabled, loading, empty, error, long content, and dark mode if the design system has one.
- Until v1.0.0 the owner reviews at 1280 px on the laptop. At 390 px, the only check is that nothing breaks (ADR-0013). There's no simulated device frame.

## 5. State and data

| Need | Solution | Why |
|---|---|---|
| Server data | Thin `api/` wrappers + React's `use`/Suspense or a small hook. TanStack Query only if caching pain shows up (needs an ADR) | Ponytail: no dependency until there's a real need |
| Forms | Native `<form>` + `FormData` + the shared Zod schema | The platform already does this |
| Global UI state | None at first; React context if needed | YAGNI |
| Routing | History API + a tiny path matcher in the app (ADR-0012) | 5 routes don't need a router; add React Router with a new ADR if loaders are needed |
| Offline | Service worker cache + IndexedDB queue for shopping-list writes | Spec in Sprint 4 |

## 6. Navigation

| Width | Navigation | Source |
|---|---|---|
| < 1200 px | Bottom tab bar, 5 items: **Today** (`/`) · **Recipes** (`/recipes`) · **Plan** (`/plan/:week`) · **Groceries** (`/groceries/:week`) · **Targets** (`/targets`) | Dashboard Mobile (items adapted to scope; approved, PRD Q7) |
| ≥ 1200 px | Sidebar with the five mobile destinations plus **Ingredients** (`/ingredients`) | SPEC-009 |

## 7. Styling

- The only source of design values is the CSS custom properties in `tokens.css`, generated from the design system.
- Components use CSS Modules. There's no CSS-in-JS runtime.
- Mobile-first media queries, with touch targets of at least 44 px.
- Charts follow `docs/design-system/dataviz.html`.

## 8. Quality gates specific to the frontend

- Every component has a `*.test.tsx` that covers behaviour and states (Testing Library). Every state is checked with axe (`color-contrast` temporarily off, ADR-0008).
- Every playground page has a Playwright screenshot test, and approved screenshots are committed.
- Lighthouse CI budgets: Performance ≥ 90, Accessibility ≥ 90 (100 once ADR-0008 is resolved), Best Practices ≥ 95, PWA installable.
