---
name: build-page
description: Build or rework one NutriGo page so it matches its prototype in design/proposals/. Use for any work on Today, Meal plan, Groceries, Recipes, Ingredients or Targets & settings.
---

# Build a page

Follow the five steps of `docs/how-we-work.md`, one step per run.

1. Read the page's row in `docs/plan.md` and its issue to find the current step. Only one page may be in progress.
2. Read the prototype in parts: grep the block you need, never load the whole file (160 to 370 KB each).
3. Do that step only.
   - **Scope**: list blocks, dialogs and actions in a table with your keep / later / drop advice. Stop for the owner.
   - **Look**: port structure, class names and CSS with the demo data, then run `npm run compare -- <page>` until 0 differences are open. Fix them, or add them to `scripts/compare-accepted.json` with the reason. Don't open the image to check your own work. Then show the owner the image at 1440 and 1280 px and the accepted list. Stop for the owner.
   - **Data, interactions, lock**: test first for logic and API.
4. Run lint, typecheck and tests. Update `docs/plan.md`.

Never restyle, simplify or "improve" the prototype without asking. Report a difference instead of hiding it.
