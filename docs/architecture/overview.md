# Architecture

One Node process serves the web app and the API, and stores everything in one SQLite file. One user, no login ([ADR-0002](adr/0002-no-auth-edge-protection.md)).

## What runs

```mermaid
flowchart LR
    owner(["👤 You<br/>laptop or phone"])
    subgraph image["One Docker image"]
        web["🖥️ apps/web<br/>React pages"]
        api["⚙️ apps/api<br/>Hono, /api/*"]
        db[("🗄️ SQLite<br/>nutrigo.db")]
    end
    off["🌍 Open Food Facts"]

    owner --> web
    web -- "fetch /api/*" --> api
    api --> db
    api -. "import an ingredient" .-> off
```

The French food table (CIQUAL) is inside the database, so it works offline.

## Where to look

| I want to change | Go to | Read |
|---|---|---|
| What a page looks like | `apps/web/src/pages/` | [frontend.md](frontend.md) |
| The sidebar or a shortcut | `apps/web/src/shell/` | [frontend.md](frontend.md) |
| A calculation (kcal, cost, week) | `packages/shared/src/` | the test next to the file |
| What the API answers | `apps/api/src/routes/` | [backend.md](backend.md) |
| What is stored | `apps/api/src/db/schema.ts` | [data-model.md](data-model.md) |

`packages/shared` never imports from the apps. The web app only reaches the database through the API.

## One request, end to end

Adding a recipe to Tuesday lunch. The same Zod schema describes the data on both sides.

```mermaid
sequenceDiagram
    actor You
    participant Page as PlanPage
    participant API as API route
    participant DB as SQLite
    You->>Page: pick a recipe for Tuesday lunch
    Page->>API: POST /api/plans/2026-W43/entries
    API->>API: check the body with MealEntryInput
    API->>DB: insert meal_entry
    API-->>Page: 201, the saved entry
    Page-->>You: the meal and the new day total
```

## Choices that apply everywhere

| Topic | Choice |
|---|---|
| Errors | The API logs unexpected errors to stderr. Pages show a message and a way to retry |
| Settings | Environment variables, checked at start: `DATABASE_PATH`, `PORT`, `WEB_ROOT` |
| Offline | The grocery list and the plan stay readable. Grocery edits wait in the browser, then sync |
| Dates | ISO weeks (`2026-W43`, Monday first) and `2026-10-23` |
| Hosting | Local until v1.0.0, then Railway ([ADR-0004](adr/0004-railway-deployment.md)) |
