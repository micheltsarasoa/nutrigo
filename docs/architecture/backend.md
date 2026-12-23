# Backend

Hono on Node 24, SQLite through Drizzle. The TypeScript runs directly, without a build.

## Folders

| Folder or file | Holds |
|---|---|
| `src/index.ts` | Start: read the environment, open the database, serve |
| `src/app.ts` | Which route file answers which URL |
| `src/routes/` | One file per resource |
| `src/db/schema.ts` | The tables, see [data-model.md](data-model.md) |
| `src/db/demo.ts` | The prototype's data, for `npm run demo` and `npm run compare` |

Calculations live in `packages/shared` as pure functions, so the web app uses the same ones.

## Routes

All start with `/api`. The exact fields are in the Zod schemas of `packages/shared`.

| Resource | Routes |
|---|---|
| `/ingredients` | list, create, read, change, delete · `/search` and `/import` (CIQUAL, Open Food Facts) · `/:id/usage`, `/:id/replace` |
| `/recipes` | list, create, read, change, delete · `/favourites` |
| `/plans/changes` | puts and removes entries in any week, in one go. Undo is a change too |
| `/plans/:week` | read · `/entries` add, change, remove · `/entries/:id/eaten` tick, untick · `/copy-meal` from another day · `/days/:date` put a day back (Undo) · `/suggestions` for the empty meals, read only |
| `/plans/frequent?date=` | what was eaten most in the 4 weeks up to that date |
| `/fridge/:week` | the week's meals in grams, the stock and the foods |
| `/fridge/stock` | replaces the stock of some foods. Undo sends the old one |
| `/nutrition` | `/day/:date`, `/week/:week` |
| `/shopping-lists` | the progress of each week |
| `/shopping-lists/:week` | read · `/preview`, `/generate` · `/items` add, change, remove · `/stock` subtract the Fridge or not, per food too · `/shop` bought items go to the Fridge, or come back |
| `/spending` | the last 8 weeks: paid, estimated, by category |
| `/targets` | read, save · `/history`, restore a version |
| `/settings` | read, save · `/nutrition-sources`, `/diagnostics` |
| `/health` | is the app running, is the database open |

## Errors

Every error has the same shape:

```json
{ "error": { "code": "VALIDATION_FAILED", "message": "…", "fields": { "servings": "…" } } }
```

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | The request is wrong. `fields` says where |
| 404 | `NOT_FOUND` | Unknown id, week or route |
| 409 | `CONFLICT` | Name already used, or ingredient used by a recipe |
| 502 | `UPSTREAM_FAILED` | Open Food Facts didn't answer |
| 500 | `INTERNAL` | A bug. Details go to stderr only |

## Rules

- Every change to `meal_entry` in `plans.ts` goes through `withStock`: eaten meals take their food out of the stock.
- A write that touches several rows runs in **one transaction**.
- The database guards the data too: `CHECK`, `UNIQUE`, foreign keys.
- Never edit a released migration. Add a new one.
