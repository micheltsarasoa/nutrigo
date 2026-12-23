# Ingredients

Prototype: [`ingredients.html`](../../design/proposals/ingredients.html). Code: `apps/web/src/pages/ingredients/`. Method: [how-we-work.md](../how-we-work.md).

| Step | Status |
|---|---|
| 1 Scope | Approved on 23 Dec 2026, as advised below |
| 2 Look | Approved on 23 Dec 2026 |
| 3 Data | Done on 23 Dec 2026 |
| 4 Interactions | To do |
| 5 Lock | To do |

"App today" is the app before this work: ✅ works, 🟡 partly, ❌ missing.

## Decisions

The owner took the five advices on 23 Dec 2026.

| # | Question | Advice |
|---|---|---|
| D1 | An ingredient opens in a panel over the table, and the editor in a dialog. In the app, the editor is a separate page and there is no panel | The prototype's way, as in Recipes. The addresses stay (`/ingredients/12`) |
| D2 | Delete can be undone in the prototype. In the app it is final, and refused when the ingredient is in the diary, a grocery list or a deleted recipe | Hide the ingredient instead of erasing it, as in Recipes. Only a recipe that still exists blocks it. Undo brings it back |
| D3 | The prototype shows a "usual portion" (oats: 50 g), but its editor has no field for it. The app doesn't have it at all | Save it, with a field in the editor. A new line in a recipe can then start at that amount instead of 100 g |
| D4 | Search finds "oats" for "Flocons d’avoine" thanks to a second name. No editor has a field for it | Add an optional "Other names" field to the editor |
| D5 | The prototype finds an Open Food Facts product by its barcode only, and fills in a price. The app also searches by name; Open Food Facts gives us no price | Keep both searches in that tab. Leave the price empty |

## Top bar

| # | Block | App today | Advice |
|---|---|---|---|
| 1 | Line under the title: ingredients, imported, recipes | 🟡 ingredients only | Keep |
| 2 | Search (`/`) by name or second name, accents ignored | 🟡 name only, accents count | Keep, see D4 |
| 3 | Commands button | ❌ | Keep |
| 4 | Import (I) and New ingredient (N) | 🟡 no key for Import | Keep |

## Green card

| # | Block | App today | Advice |
|---|---|---|---|
| 5 | Macro triangle: each ingredient placed by where its kcal come from, dot size = kcal, protein-rich zone | 🟡 plain dots | Keep |
| 6 | Triangle: details on hover, click to open, legend that filters, arrow keys, dot lit with its row | 🟡 click only | Keep |
| 7 | Four figures: ingredients, in recipes, median kcal, kcal to check | 🟡 other figures | Keep |
| 8 | "Most used" and "Cheapest protein", four each | 🟡 highest protein only | Keep |
| 9 | Title with the cheapest protein, and advice with one button: "Review them", "Show them" | ❌ | Keep |

"kcal to check" means that the kcal and the macros disagree by more than 15%.

## Table

| # | Block | App today | Advice |
|---|---|---|---|
| 10 | One tab per category, with its count | ✅ other look | Keep |
| 11 | Quick filters: imported, unused, protein ≥ 20 g, kcal check | ❌ | Keep |
| 12 | "8 of 62 ingredients · unused" and Clear filters | ❌ | Keep |
| 13 | Compact or comfortable rows (V), remembered on the device | ❌ | Keep |
| 14 | Choose the columns, remembered on the device | ❌ | Keep |
| 15 | Sort from a column title or the Sort menu | 🟡 a list of choices | Keep |
| 16 | Row: name, second name, source, kcal split, macros with bars | 🟡 no bars or second name | Keep |
| 17 | Optional columns: category, fibre, sugars, sodium, price, protein cost, used in | 🟡 category, price, used in | Keep |
| 18 | Protein cost coloured from cheap to pricey | ❌ | Keep |
| 19 | Warning on a row when kcal and macros disagree | ❌ | Keep |
| 20 | Edit a number in its cell: double-click or F2, Tab goes to the next one | 🟡 four numbers | Keep |
| 21 | Tick rows (Space, Shift for a range, A for all): compare, change category, delete the unused | 🟡 compare only | Keep |
| 22 | Menu of a row: open, edit, duplicate, compare, replace, delete | ❌ | Keep |
| 23 | Keyboard: ↑ ↓ between rows, Enter, E, D, C, Del | ❌ | Keep |
| 24 | Nothing found: clear the filters, create or import it | 🟡 a message | Keep |

## Ingredient panel

| # | Block | App today | Advice |
|---|---|---|---|
| 25 | Side panel, with previous and next ingredient (← →) | ❌ | Keep, see D1 |
| 26 | Head: ring of its kcal, category, source, names, unit | ❌ | Keep |
| 27 | Buttons: edit, duplicate, compare, delete | 🟡 delete, in the editor | Keep |
| 28 | Five facts: energy, protein share, price, protein cost, recipes | ❌ | Keep |
| 29 | Nutrition facts per 100 g, per portion or per piece | ❌ | Keep, see D3 |
| 30 | When kcal and macros disagree: one button to use the macros' kcal | ❌ | Keep |
| 31 | Recipes that use it, with grams and share of a serving; click to open the recipe | ❌ | Keep |
| 32 | Where its kcal come from, and a portion in your day | ❌ | Keep, see D3 |
| 33 | Price: pack, per 100 g, per portion, rank among the cheapest proteins | ❌ | Keep |
| 34 | Source, its code and the last change | ❌ | Keep |

## Dialogs

| # | Block | App today | Advice |
|---|---|---|---|
| 35 | Editor, basics: name, category, unit, grams per piece or per ml | ✅ other look | Keep, plus D3 and D4 |
| 36 | Editor, nutrition: kcal, macros, fibre, sugars, sodium, with a live check of the kcal | 🟡 no check | Keep |
| 37 | Editor, price of a pack | ✅ other look | Keep |
| 38 | Editor, live side: preview of the row, kcal split, place on the triangle | ❌ | Keep |
| 39 | Editor: name already taken, impossible values, "Discard your changes?", Ctrl + Enter | 🟡 | Keep |
| 40 | Import from CIQUAL: search, preview, "You already have it", review before saving | 🟡 a plain list | Keep |
| 41 | Import from Open Food Facts: barcode with its check digit, preview | 🟡 the same list | Keep, see D5. Without the Nutri-Score |
| 42 | Compare 2 to 4: per 100 g, 100 kcal or portion, best value in green, a summary sentence | 🟡 a small table | Keep |
| 43 | Delete: says that nothing else changes, works on several | 🟡 a message when refused | Keep, see D2 |
| 44 | Used in recipes: replace it everywhere, with close matches, same grams or same kcal, and a preview per recipe | 🟡 no preview or matches | Keep, with Undo |
| 45 | Palette: commands, recently changed, CIQUAL foods you don't have yet | 🟡 the shared search only | Keep |
| 46 | Message after each action, with Undo | ❌ | Keep |
| 47 | Window with all the shortcuts (`?`) | ❌ | Drop, as on the other pages |

## In the app, not in the prototype

| # | Feature | Advice |
|---|---|---|
| A | Loading and error messages, with "Try again" | Keep |
| B | A source can be turned off in the settings; a message when Open Food Facts doesn't answer | Keep, in the import dialog |
| C | "Delete refused 409" in the prototype's text | Drop the code: say it in plain words |

## Differences with the prototype

- The triangle names the ingredients used in the most recipes, when two names don't touch. The prototype picks seven by hand.
- "Selected", not "ticked", as on the other pages.
- Below 1200 px the page holds, without a layout of its own (ADR-0013).

## Next step

**Branch:** `feat/ingredients`, on top of `feat/recipes`. No PR.

**Step 4, interactions**

- Dialogs of blocks 35 to 45: today "Edit", "New ingredient" and "Import" open the old `IngredientEditPage.tsx`; "Compare" shows the old comparison under the table; the rest says "Not ready yet" (`later` in `IngredientsPage.tsx`).
- The API is ready (step 3). Nothing on the page calls these yet:
  - `portionG` and `secondName` are accepted on create, import and change. The editor needs a field for each.
  - Delete and its Undo: `PUT /api/ingredients/archived { ids, archived }` (ADR-0020). Undo of create, duplicate and import: `DELETE /:id`.
  - Replace: `POST /:id/replace` answers with `before`. Undo sends it as `lines` to `POST /:id/replace/undo`.
  - Import: `GET /api/ingredients/search` gives `brand`, `packQty` and `packUnit` for Open Food Facts. "You already have it" compares `source` and `externalId`. The demo has the whole CIQUAL table.
- The editor must refuse to clear "grams per piece" while a recipe counts the ingredient in pieces: the API accepts it, then can't compute that recipe.
- Copy how Recipes does it: `Editor.tsx`, `draft.ts`, `DeleteDialog.tsx`, `commands.tsx`, `use-recipe-actions.ts`.
- Missing on the page: details on hover and arrow keys on the triangle, a dot lit with its row, Tab to the next number, an error under a wrong number, the keys E, D, C, Del and Shift with the arrows.

**Step 5, lock:** the views in `VIEWS` (`apps/web/e2e/pages.spec.ts`), and a test per main action.

**Later, elsewhere:** in Groceries, after adding an item from the palette, the focus doesn't always go to its row.
