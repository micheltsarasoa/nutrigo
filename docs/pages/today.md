# Today

Prototype: [`today.html`](../../design/proposals/today.html). Code: `apps/web/src/pages/today/`. Method: [how-we-work.md](../how-we-work.md).

| Step | Status |
|---|---|
| 1 Scope | Approved on 22 Dec 2026, as advised below |
| 2 Look | Approved on 22 Dec 2026 |
| 3 Data | Done |
| 4 Interactions | Done |
| 5 Lock | Tests done. **Next**: the owner uses the page |

"App today" is the app before this work: ✅ works, 🟡 partly, ❌ missing.

## Top bar

| # | Block | App today | Advice |
|---|---|---|---|
| 1 | Previous and next day, date, Back to today | 🟡 other layout | Keep |
| 2 | Week strip, with a kcal ring per day | 🟡 numbers, no rings | Keep |
| 3 | Search button that opens the command palette | 🟡 opens the food picker | Keep |

## Green card

| # | Block | App today | Advice |
|---|---|---|---|
| 4 | Rings: kcal split by meal, three macros, planned part hatched | 🟡 not split by meal | Keep |
| 5 | Headline for each case: on pace, over, empty, past day, future day | 🟡 one sentence | Keep |
| 6 | Eaten, Planned, Goal, Projected | ✅ | Keep |
| 7 | Macros with percent, bar, left and planned | 🟡 no percent, no "left" | Keep |
| 8 | Advice line with a one-click add | ❌ | Keep, with the owner's own foods |
| 9 | Hovering a meal lights it up in the rings | ❌ | Keep |

## Food diary

| # | Block | App today | Advice |
|---|---|---|---|
| 10 | The four meals always shown, with a message when empty | ❌ empty meals are hidden | Keep |
| 11 | Meal header: icon, item count, energy bar, total, "Next meal" | 🟡 name and total | Keep |
| 12 | Row: food icon, macros, quantity, kcal | 🟡 no macros | Keep |
| 13 | Planned row with a "Mark eaten" button | 🟡 a checkbox | Keep |
| 14 | Row buttons: not eaten, edit, duplicate, move, delete | 🟡 in a dialog | Keep |
| 15 | Meal menu: add, copy yesterday's, mark all eaten, clear | ❌ | Keep |
| 16 | Drag a row to another meal | ❌ | Later: Move does the same |
| 17 | Swipe a row on a phone | ❌ | Later: phone comes after desktop |
| 18 | "From your meal plan" icon | ❌ | Drop: the database doesn't store where an entry came from |
| 19 | Meal times (07:45, 12:30…) | ❌ | Drop: fixed text in the prototype, nobody enters them |

## Right column

| # | Block | App today | Advice |
|---|---|---|---|
| 20 | Week chart: average, days on target, click a day to open it | 🟡 chart only | Keep |
| 21 | Repeat yesterday's breakfast, copy yesterday's lunch | ❌ | Keep |
| 22 | Frequent foods, one click to add | ❌ | Keep, from the last 4 weeks |
| 23 | Floating "Add food" button | ❌ | Keep |

## Dialogs and messages

| # | Block | App today | Advice |
|---|---|---|---|
| 24 | Add food: recent foods, filter, quantity, meal, live effect on the day | 🟡 plain picker | Keep |
| 25 | Edit an entry in the same dialog | 🟡 another dialog | Keep |
| 26 | Type "skyr 150 breakfast" in the palette to add it | ❌ | Keep |
| 27 | Message after each action, with Undo | ❌ | Keep |

## In the app, not in the prototype

| # | Feature | Advice |
|---|---|---|
| A | Asks how many servings were eaten when a recipe is ticked | Drop the question: one click eats the planned amount, Edit changes it |
| B | Chart or table switch on the week chart | Drop the switch, keep the figures for screen readers |
| C | Recipes counted in servings (the prototype uses grams) | Keep servings, like Meal plan |

## API work this needs

- Done: macros and food category on each plan entry (4, 7, 9, 11, 12).
- Done: copy one meal from another day in a single write (15, 21).
- Done: most used foods of the last 4 weeks (22).
- Done: put a whole day back in a single write (27).

## How Undo works

Before a change, the page keeps the day's entries. Undo sends them back with `PUT /api/plans/:week/days/:date`, so one route undoes every action. Undoing an older message also undoes what came after it, like the prototype.

## What the palette reads

`skyr 150 breakfast`, in any order, in English or French (`petit-déj`, `goûter`). Grams for a food, servings for a recipe. No quantity: the dialog opens. No meal: the meal of this hour.

## Differences from the prototype

- Recipes are counted in servings, so their quick buttons are 0.5, 1, 1.5 and 2.
- The dialogs open with an animation but close at once.
- Rows don't glide to their new place after a move.
- Later: drag and drop, swipe.

## How the advice line picks a food

Rules: `apps/web/src/pages/today/advice.ts`. The first one that applies wins.

| The day | Advice |
|---|---|
| Past, or to come | A summary, no button |
| More than 3% over the kcal goal | Make the largest planned food smaller |
| At least 10 g of protein missing | A dairy food |
| Another macro more than 8% short | Fruit for carbs, nuts or cheese for fat |
| Otherwise | Nothing to add |

The food comes from the owner's ingredients: the one that brings the most of the macro for the fewest kcal.
