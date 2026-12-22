# Plan: one page at a time

The target is the prototype in [`design/proposals/`](../design/proposals/) (copy of the "NutriGo · Proposals" artifact, 3 Dec 2026). Method: [how-we-work.md](how-we-work.md). Decision: [ADR-0018](architecture/adr/0018-page-by-page.md).

**Rule: one page in progress. The next page starts when the owner has accepted the current one.**

| # | Step | Prototype | Status |
|---|---|---|---|
| 0 | Base: demo data, comparison script, shell | shared by all pages | To do |
| 1 | Today | `today.html` | To do |
| 2 | Meal plan | `plan.html` | To do |
| 3 | Groceries | `groceries.html` | To do |
| 4 | Recipes | `recipes.html` | To do |
| 5 | Ingredients | `ingredients.html` | To do |
| 6 | Targets & settings | `settings.html` | To do |
| 7 | One week of real use, then tag v1.0.0 | | To do |

The order follows daily use: Today, Meal plan and Groceries first. The API already serves all six pages, so no page waits for another.

## Step 0: base

- [ ] **Demo data**: a seed with the prototype's own data (week 43 of 2026, 62 ingredients, 25 recipes, targets 2200/240/160/75) and a fixed "today" of 23 Oct 2026, demo and tests only. Without the same data, a comparison proves nothing.
- [ ] **Comparison script**: prototype and app side by side at 1440 and 1280 px, one image per page.
- [ ] **Base CSS**: copy the rules shared by the six prototype files once. Relax Stylelint so page CSS may keep the prototype's `px` values.
- [ ] **Shell**: sidebar icons, "Daily targets" card with Edit, keyboard shortcut list, theme switch, top bar.

## Gaps seen on 22 Dec 2026

First screen of the app (`integration/v1-courses`, PR #301) against the prototype at 1440 px, light theme, with the same targets but different meals. Dialogs, menus, dark theme and phone are not compared yet: each page's step 1 completes its list.

| Page | Missing or different |
|---|---|
| Today | Insight with its action; diary rows by ingredient with macros; meal icons and menus; frequent foods and "repeat yesterday"; floating Add food button |
| Meal plan | Fuel gauge per day; energy split; grocery estimate; meal-coloured cells; eaten marks; menus per day; docked recipe drawer |
| Groceries | Basket ring and paid/to-buy bar; insight; grouping by aisle; "Needed for" column; pack detail; total kcal (the API returns none) |
| Recipes | Dish pictures on the map; "Up next from your plan"; insight; filter counts and quick filters; cards with macros, plan status and health ring |
| Ingredients | Labels on the triangle; most used and cheapest protein; insight; row icons, second name and bars; fibre column; column picker |
| Targets & settings | One-line target rows with reference ranges; macro balance bar; preset comparison; "Impact on week" and "Coverage" visible without unfolding |

## After v1.0.0

| Version | Content |
|---|---|
| v1.1.0 | Railway, Cloudflare Access, off-site backups (PRD D-1 to D-4) |
| v1.2.0 | AI help, only if the local suggestions prove too weak (PRD A-1 to A-5) |
