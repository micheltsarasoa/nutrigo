# Plan: one page at a time

The target is the prototype in [`design/proposals/`](../design/proposals/) (copy of the "NutriGo · Proposals" artifact, 22 Dec 2026). Method: [how-we-work.md](how-we-work.md). Decision: [ADR-0018](architecture/adr/0018-page-by-page.md).

**Rule: one page in progress. The next page starts when the owner has accepted the current one.**

| # | Step | Prototype | Status |
|---|---|---|---|
| 0 | Base: demo data, comparison, sidebar | shared by all pages | **Done** |
| 1 | Today | `today.html` | [**Done**](pages/today.md) |
| 2 | Meal plan | `plan.html` | [**Done**](pages/plan.md) |
| 3 | Groceries | `groceries.html` | [**Done**](pages/groceries.md) |
| 4 | Recipes | `recipes.html` | [**Done**](pages/recipes.md) |
| 5 | Ingredients | `ingredients.html` | [**Done**](pages/ingredients.md) |
| 6 | Targets & settings | `settings.html` | [**Done**](pages/settings.md) |
| 7 | Fridge | `fridge.html` | [**Data done, interactions next**](pages/fridge.md) |
| 8 | One week of real use, then tag v1.0.0 | | After the Fridge |

The order follows daily use: Today, Meal plan and Groceries first. The API already serves the first six pages. The Fridge has its own tables (ADR-0021).

## Step 0: what is ready

| Tool | Use |
|---|---|
| `npm run demo` | The app with the prototype's data, on http://localhost:3000. Your own data is untouched |
| `npm run compare` | Prototype (left) and app (right), one image per page, width and theme in `compare/`, plus the measured differences in the terminal |
| `src/shell/` | The sidebar. Same look as the prototype, but it lists only the shortcuts that work today |
| `src/prototype.css` | The prototype's variables, so its CSS can be copied as is |

**Expect small kcal differences on Today and Meal plan.** Their prototypes use hand-written recipe values (325 kcal for the skyr bowl). The Recipes prototype computes them (340 kcal), and so does the app.

## After v1.0.0

| Version | Content |
|---|---|
| v1.1.0 | Railway, Cloudflare Access, off-site backups (PRD D-1 to D-4) |
| v1.2.0 | AI help, only if the local suggestions prove too weak (PRD A-1 to A-5) |
