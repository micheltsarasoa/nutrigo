# Today: scope

Step 1 of 5 ([how-we-work.md](../how-we-work.md)). Prototype: [`today.html`](../../design/proposals/today.html). **Waiting for the owner's choice.**

"App today" compares with what the app does now: ✅ works, 🟡 partly, ❌ missing.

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

- Macros and food category on each plan entry (4, 7, 9, 11, 12).
- Copy one meal from another day in a single write (15, 21).
- Most used foods of the last 4 weeks (22).
