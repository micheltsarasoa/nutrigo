# Recipes

Prototype: [`recipes.html`](../../design/proposals/recipes.html). Code: `apps/web/src/pages/recipes/`. Method: [how-we-work.md](../how-we-work.md).

| Step | Status |
|---|---|
| 1 Scope | Approved on 23 Dec 2026, as advised below |
| 2 Look | Approved on 23 Dec 2026 |
| 3 Data | Done on 23 Dec 2026 |
| 4 Interactions | Done on 23 Dec 2026 |
| 5 Lock | Done on 23 Dec 2026, waiting for the owner |

"App today" is the app before this work: ✅ works, 🟡 partly, ❌ missing.

## Decisions

The owner took the five advices on 23 Dec 2026.

| # | Question | Advice |
|---|---|---|
| D1 | A recipe opens in a panel over the library, and the editor in a dialog. In the app, both are separate pages | The prototype's way. The addresses stay (`/recipes/12`), so links and the Back button still work |
| D2 | In the prototype a recipe has several meal types: "Lunch, Dinner". In the app it has one | Several. The first one gives the colour. Meal plan's filters and suggestions follow |
| D3 | "Mark cooked" without planning the meal. The app only knows the meals eaten | Save a "last cooked" date on the recipe. It adds nothing to the diary |
| D4 | Delete can be undone in the prototype. In the app it is final | Hide the recipe instead of erasing it. Undo brings it back with its planned meals |
| D5 | The prototype's editor only takes grams. The app also takes ml and pieces | Keep the three units: "2 eggs" is easier to type than "110 g" |

Already decided with Meal plan (its D1 and D2): the drawing is chosen in the editor, and a "Veggie" box is added there.

## Top bar

| # | Block | App today | Advice |
|---|---|---|---|
| 1 | Line under the title: recipes, ingredients, meals planned | 🟡 recipes only | Keep |
| 2 | Search (`/`) by name, second name or ingredient, accents ignored | 🟡 accents count, no second name | Keep, without the recipe's second name: the editor has no field for it |
| 3 | Commands button | ❌ | Keep |
| 4 | Grid or list (G), remembered on the device | ✅ other place | Keep |
| 5 | Select (S) and New recipe (N) | 🟡 no keys | Keep |

## Green card

| # | Block | App today | Advice |
|---|---|---|---|
| 6 | Macro map: each dish drawn at its kcal and protein, sweet spot, protein share lines | 🟡 plain dots | Keep |
| 7 | Map: details on hover, click to open, legend that filters, dish lit with its card | 🟡 click only | Keep |
| 8 | Four figures: recipes, average kcal, high protein, meals left this week | 🟡 no planned meals | Keep |
| 9 | "Up next from your plan": the next three meals | ❌ | Keep |
| 10 | Advice with one button: "Show them", "Sort by health" | ❌ | Keep |

"High protein" becomes 25% of the energy or more, as in the prototype. The app says 20 g or more.

## Library

| # | Block | App today | Advice |
|---|---|---|---|
| 11 | One tab per meal type, with its count | 🟡 no count | Keep, see D2 |
| 12 | Quick filters: high protein, under 20 min, veggie, favourites, this week | 🟡 favourites only | Keep |
| 13 | "8 of 25 recipes · veggie" and Clear filters | ❌ | Keep |
| 14 | Sort: name, calories, protein, health, time, rating, recently cooked | 🟡 5 of 7 | Keep |
| 15 | Card: drawing, time, health ring, kcal, macros, tags, plan status, heart, menu | 🟡 no drawing, macros, status or menu | Keep |
| 16 | List: the same in columns, sorted from their titles, with the last time cooked | 🟡 simpler | Keep |
| 17 | The matching ingredient on the card: "with Lentilles corail" | ❌ | Keep |
| 18 | Nothing found: clear the filters, or create "dahl" | 🟡 no create | Keep |
| 19 | Select several (Shift for a range, A for all): favourite, delete | 🟡 favourite only | Keep |
| 20 | Menu of a card: open, plan, edit, duplicate, favourite, cooked, delete | ❌ | Keep |
| 21 | Keyboard: arrows between cards, E, F, P, D, Del | ❌ | Keep |

## Recipe panel

| # | Block | App today | Advice |
|---|---|---|---|
| 22 | Side panel, with previous and next recipe (← →) | ❌ own page | Keep, see D1 |
| 23 | Head: large drawing, tags, title, description, last time cooked | 🟡 | Keep |
| 24 | Rate with a click on the stars | 🟡 in the editor | Keep. It leaves the editor |
| 25 | Buttons: add to plan, duplicate, mark cooked, delete | 🟡 plan and delete | Keep, see D3 and D4 |
| 26 | Six facts: prep, cook, total, difficulty, steps, health | 🟡 | Keep |
| 27 | This week: when it is planned, when it was eaten | ❌ | Keep |
| 28 | Ingredients for the servings you choose (− +), with kcal and share | 🟡 quantities only | Keep |
| 29 | Steps to tick, with a progress bar | ❌ | Keep. The ticks last until you leave the page, as in the prototype |
| 30 | Tools and notes | ✅ | Keep |
| 31 | Nutrition: macro ring, per serving or whole recipe | 🟡 per serving | Keep |
| 32 | Share of your daily goal | ❌ | Keep |
| 33 | Nutrition facts: sugars, fibre, sodium | ✅ | Keep |
| 34 | Health score with its seven rules, met or not | 🟡 only the rules met | Keep |

## Dialogs

| # | Block | App today | Advice |
|---|---|---|---|
| 35 | Add to plan: this week or next, days with how full they are, meal, servings, result of the day | 🟡 a date and a meal | Keep |
| 36 | Delete: says which planned meals go too, and works on several recipes | 🟡 browser window | Keep, see D4 |
| 37 | Editor, basics: name, description, meal types, servings, times, difficulty | ✅ other look | Keep, see D2 |
| 38 | Editor, drawing: the dish and its main colour | ❌ | Keep |
| 39 | Editor, ingredients: search while typing, usual quantity filled in, kcal per line | 🟡 plain list | Keep, see D5 |
| 40 | Editor: drag ingredients and steps, or Alt + ↑ ↓ | ✅ other look | Keep |
| 41 | Editor, live side: nutrition, health rules, where the kcal come from | ❌ | Keep |
| 42 | Editor: errors next to the fields and counted, "Discard your changes?", Ctrl + Enter | 🟡 | Keep |
| 43 | Palette: commands, recently cooked, "Recipes with lentils" | 🟡 the shared search only | Keep |
| 44 | Message after each action, with Undo | ❌ | Keep |
| 45 | Window with all the shortcuts (`?`) | ❌ | Drop, as on the other pages |

## In the app, not in the prototype

| # | Feature | Advice |
|---|---|---|
| A | Loading and error messages, with "Try again" | Keep |
| B | A photo, when a recipe has one, comes before the drawing | Keep, as in Meal plan |
| C | "Archived" note on a deleted recipe that was eaten | Keep |
| D | "Ingredients" link in the top bar | Drop: the sidebar has it |

## Differences with the prototype

- "Last cooked" is the last meal eaten, or the day marked by hand when it is later.
- "Lunches", not "Lunchs", in the advice line.
- In the list, the titles of the columns stand just above the rows.
- Below 1200 px the page holds, without a layout of its own (ADR-0013).
- A picked ingredient starts at 100 g a serving, or 1 piece: the app has no usual portion for each ingredient.
- The meal types keep the order in which they are ticked. The first one gives the colour.
- The delete dialog lists the planned meals of every week, not only this one.
- No animation when a card is deleted or a line moves.
