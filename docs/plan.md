# Plan: one page at a time

The target is the prototype in [`design/proposals/`](../design/proposals/) (copy of the "NutriGo · Proposals" artifact, 3 Dec 2026). Method: [how-we-work.md](how-we-work.md). Decision: [ADR-0018](architecture/adr/0018-page-by-page.md).

**Rule: one page in progress. The next page starts when the owner has accepted the current one.**

| # | Step | Prototype | Status |
|---|---|---|---|
| 0 | Base: demo data, comparison, sidebar | shared by all pages | **Done** |
| 1 | Today | `today.html` | **Step 1 of 5**: [scope](pages/today.md) to approve |
| 2 | Meal plan | `plan.html` | To do |
| 3 | Groceries | `groceries.html` | To do |
| 4 | Recipes | `recipes.html` | To do |
| 5 | Ingredients | `ingredients.html` | To do |
| 6 | Targets & settings | `settings.html` | To do |
| 7 | One week of real use, then tag v1.0.0 | | To do |

The order follows daily use: Today, Meal plan and Groceries first. The API already serves all six pages, so no page waits for another.

## Step 0: what is ready

| Tool | Use |
|---|---|
| `npm run demo` | The app with the prototype's data, on http://localhost:3000. Your own data is untouched |
| `npm run compare` | Prototype (left) and app (right), one image per page in `compare/` |
| `src/shell/` | The sidebar. Same look as the prototype, but it lists only the shortcuts that work today |
| `src/prototype.css` | The prototype's variables, so its CSS can be copied as is |

**Expect small kcal differences on Today and Meal plan.** Their prototypes use hand-written recipe values (325 kcal for the skyr bowl). The Recipes prototype computes them (340 kcal), and so does the app.

## Gaps seen on 22 Dec 2026

First screen only, at 1440 px. Dialogs and menus are not compared yet: each page's step 1 completes its list.

| Page | Missing or different |
|---|---|
| Today | Insight with its action; diary rows by ingredient with macros; meal icons and menus; frequent foods and "repeat yesterday"; floating Add food button. Scrolls sideways by 50 px on a phone |
| Meal plan | Fuel gauge per day; energy split; grocery estimate; meal-coloured cells; eaten marks; menus per day; docked recipe drawer |
| Groceries | Basket ring and paid/to-buy bar; insight; grouping by aisle; "Needed for" column; pack detail; total kcal (the API returns none). Insights: the Donut legend is cut off, at every width |
| Recipes | Dish pictures on the map; "Up next from your plan"; insight; filter counts and quick filters; cards with macros, plan status and health ring. Recipe page: scrolls sideways by 25 px on a phone |
| Ingredients | Labels on the triangle; most used and cheapest protein; insight; row icons, second name and bars; fibre column; column picker |
| Targets & settings | One-line target rows with reference ranges; macro balance bar; preset comparison; "Impact on week" and "Coverage" visible without unfolding |

## After v1.0.0

| Version | Content |
|---|---|
| v1.1.0 | Railway, Cloudflare Access, off-site backups (PRD D-1 to D-4) |
| v1.2.0 | AI help, only if the local suggestions prove too weak (PRD A-1 to A-5) |
