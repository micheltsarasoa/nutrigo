# Fridge

Prototype: [`fridge.html`](../../design/proposals/fridge.html), 22 Dec 2026. Code: `apps/web/src/pages/fridge/`. Method: [how-we-work.md](../how-we-work.md).

| Step | Status |
|---|---|
| 1 Scope | Approved on 23 Dec 2026, as advised below |
| 2 Look | Accepted by the owner, 23 Dec 2026 |
| 3 Data | Done, [ADR-0021](../architecture/adr/0021-fridge-stock.md) |
| 4 Interactions | Next |
| 5 Lock | |

"App today": 🟡 partly, ❌ missing.

## Decisions

The owner took the four advices on 23 Dec 2026.

| # | Question | Advice |
|---|---|---|
| D1 | `design/proposals/` held the 3 Dec files. The 22 Dec artifact adds `fridge.html` and changes the six others: Fridge link, stock, and one shared set of demo foods | Copy the seven files. On the six accepted pages, port only what is about the Fridge (blocks 27 to 38). List any other difference for the owner instead of porting it |
| D2 | Groceries D2 says: what was at home on the last list starts at home on the next one. With a real stock, the two rules contradict each other | The stock replaces that rule. "At home" on a row adds its quantity to the Fridge, as in the prototype. Lists already made don't change |
| D3 | "Put away" and the stock need the server. The grocery list works offline | Ticking stays offline. "Put away" waits for the network and says so |
| D4 | The stock starts empty, and some meals are already ticked as eaten | Those meals take nothing out. Only meals ticked after the update do |

## Already decided by the owner

From the "NutriGo project reference" artifact, 22 Dec 2026 (Q259 to Q279).

- Three fixed places: fridge, freezer, pantry. Ingredients only, no free text and no cooked portions.
- One row per food, with one exact amount and one optional use-by date per place. Adding to a place that already has some keeps the earlier date.
- "Use soon" from 7 days before the date. Food past its date still counts as in stock, with a warning.
- Marking a meal eaten takes its ingredients out at once, with Undo and no question. The soonest date goes first.
- Food that is finished is deleted, with Undo. No history, no notifications.

## Top bar

| # | Block | App today | Advice |
|---|---|---|---|
| 1 | Line under the title: "30 foods · 6 to use soon" | ❌ | Keep |
| 2 | Previous and next week (`[` `]`). A click on the week goes back to this one | ❌ | Keep |
| 3 | Search (`/`), by name and second name | ❌ | Keep |
| 4 | Add to stock (A) | ❌ | Keep |

## Green card

| # | Block | App today | Advice |
|---|---|---|---|
| 5 | Drawing of an open fridge | ❌ | Keep |
| 6 | "19 of 31 ingredients covered", with a bar: covered, partial, missing | ❌ | Keep |
| 7 | A click on covered, partial or missing filters the inventory | ❌ | Keep |
| 8 | Whole week, or remaining meals | 🟡 in Meal plan's groceries only | Keep |
| 9 | Left to buy, saved with stock, items, unpriced | ❌ | Keep |
| 10 | "Whole plan · 185,45 €" opens the budget: planned, eaten, covered, left to buy | ❌ | Keep |
| 11 | Open groceries, or Plan meals when the week is empty | ❌ | Keep |

## Inventory

| # | Block | App today | Advice |
|---|---|---|---|
| 12 | In stock and To buy, with their counts | ❌ | Keep |
| 13 | Tabs: all, fridge, freezer, pantry. In To buy: all, partial, missing | ❌ | Keep |
| 14 | Sort: use first or name. In To buy: name, amount, cost | ❌ | Keep |
| 15 | Row: food, place, amount, use by, needed, needed for, plan status | ❌ | Keep |
| 16 | Row in To buy: in stock, to buy with its packs, estimate | ❌ | Keep |
| 17 | Use-by badge: "1 day past", "Tomorrow", "5 days left", or the date | ❌ | Keep |
| 18 | "3 recipes" opens the planned meals that need the food | 🟡 in Groceries | Keep. Reuse the one of Groceries |
| 19 | Messages when the fridge is empty, nothing matches or nothing is to buy | ❌ | Keep |

## The week's meals

| # | Block | App today | Advice |
|---|---|---|---|
| 20 | Meals by day: ready, "2 missing" or eaten. Tabs: upcoming, ready, all | ❌ | Keep |
| 21 | A click shows each ingredient: needed, covered or short, past its date | ❌ | Keep |
| 22 | View plan. On narrow screens, buttons to jump between the two lists | ❌ | Keep |

## Dialogs

| # | Block | App today | Advice |
|---|---|---|---|
| 23 | Add, step 1: pick an ingredient, or New ingredient | ❌ | Keep |
| 24 | Add, step 2: amount, unit (own unit, g or pack), place, use by | ❌ | Keep |
| 25 | Edit: amount and date for each place, Remove | ❌ | Keep |
| 26 | Live line in both: in stock, needed, to buy. Message with Undo after saving | ❌ | Keep |

## On the other pages

| # | Page | Block | App today | Advice |
|---|---|---|---|---|
| 27 | All | Fridge in the sidebar and the palette | ❌ | Keep |
| 28 | Groceries | "Subtract what I have" switch, with what it saves | ❌ | Keep |
| 29 | Groceries | Review: buy a food in full anyway. Also in the row menu | ❌ | Keep |
| 30 | Groceries | Row: "150 g in stock · subtracted" | ❌ | Keep |
| 31 | Groceries | Put away after shopping: amount in whole packs, place and date per food. Undo | ❌ | Keep, see D3 |
| 32 | Groceries | "Last shop: 12 items (~31,78 €)" | ❌ | Keep |
| 33 | Groceries | At home on a row adds the food to the Fridge | 🟡 a mark only | Keep, see D2 |
| 34 | Today, Meal plan | Eaten takes the food out: "Marked as eaten · fridge updated". Undo puts it back | ❌ | Keep, see D4 |
| 35 | Meal plan | The groceries estimate leaves out the stock: "Fridge stock saves 64,97 €" | ❌ | Keep |
| 36 | Ingredients | "Add to Fridge" in the row menu, and after a new ingredient | ❌ | Keep |
| 37 | Ingredients | "Your pantry" becomes "Your ingredients" | ❌ | Keep: pantry is a place now |
| 38 | Fridge | Phone layout: the table scrolls sideways, the name stays visible | ❌ | Keep: you use it in front of the fridge |

## Next step

Step 4 (interactions and states). The page works on the real stock. Marking a meal eaten already takes its food out, on the server.

1. Fridge: read the page again when it comes back to the front, so a change made on the phone shows. Phone layout (38), dark theme, keyboard.
2. Today and Meal plan (34, 35): only the messages and the estimate are missing.
3. Ingredients (36, 37), then the palette (27).
4. Groceries (28 to 33). `atHomeBefore` in `apps/api/src/routes/planned-items.ts` goes away (D2). Put away can use `PUT /api/fridge/stock`: it takes several foods.

`npm run compare -- groceries` stops until then: the new prototype subtracts the stock, so "Myrtilles" is not in its list.

Kept differences: the sidebar shows Ctrl K and writes [ and ] apart, as on every page.
