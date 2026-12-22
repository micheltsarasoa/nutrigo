# Meal plan

Prototype: [`plan.html`](../../design/proposals/plan.html). Code: `apps/web/src/pages/plan/`. Method: [how-we-work.md](../how-we-work.md).

| Step | Status |
|---|---|
| 1 Scope | Approved on 22 Dec 2026, as advised below |
| 2 Look | Approved on 22 Dec 2026 |
| 3 Data | Done |
| 4 Interactions | Done |
| 5 Lock | To do |

"App today" is the app before this work: ✅ works, 🟡 partly, ❌ missing.

## Decisions

The owner took the four advices on 22 Dec 2026.

| # | Question | Advice |
|---|---|---|
| D1 | The prototype has 16 dish drawings, one per recipe. The app shows one per meal, so every breakfast looks the same | Save a drawing on each recipe. The meal's drawing until one is chosen, in the recipe editor (page 4). A photo, if there is one, comes first |
| D2 | The "Veggie" filter: the app can't tell, because tofu and beef are both "protein" | Later, with a "Veggie" box on the recipe (page 4) |
| D3 | When is a day on target? The app says within 5% of the goal, the prototype from 10% under to 5% over | The prototype's rule |
| D4 | A meal added or copied to a past day counts as eaten in the prototype | Same. The app leaves it planned today |

## Top bar

| # | Block | App today | Advice |
|---|---|---|---|
| 1 | Previous and next week, week number, dates, This week | 🟡 other layout | Keep |
| 2 | Search button that opens the command palette | ❌ no button | Keep |
| 3 | Recipes button (R) that opens the drawer | 🟡 no shortcut | Keep |
| 4 | Add meal button (N) | ✅ | Keep |

## Green card

| # | Block | App today | Advice |
|---|---|---|---|
| 5 | Energy ribbon: curve, target zone, today, dotted days to come, over in orange | 🟡 straight line | Keep |
| 6 | Four bars per day, darker when the meal is bigger, hatched when empty | 🟡 filled or empty | Keep |
| 7 | Click a day to go to it on the board | ❌ | Keep |
| 8 | Headline: "2 of 7 days on target", empty week, perfect week | 🟡 | Keep |
| 9 | Average per day, days on target, meals out of 28, groceries in euros | 🟡 no groceries | Keep |
| 10 | Energy split of the week next to the goal, average protein | ❌ | Keep |
| 11 | Advice line: empty slots, a day over, low protein, balanced week | ❌ fixed text | Keep |
| 12 | "Fill 3 gaps" and "Build grocery list" | 🟡 no count | Keep |

## Week board

| # | Block | App today | Advice |
|---|---|---|---|
| 13 | Day header: kcal, fuel gauge, "303 kcal left", check when all is eaten | 🟡 no gauge, no check | Keep |
| 14 | Hovering a day: card with macros, kcal per meal and one tip | ❌ | Keep |
| 15 | Meal column: colour, icon, average, kcal of the day pointed at | 🟡 one number | Keep |
| 16 | Recipe card: drawing, servings, kcal, macro bar, eaten mark | 🟡 no bar, no mark | Keep, see D1 |
| 17 | Ingredient shown as a small row, not as a card | ❌ | Keep |
| 18 | Empty slot: icon and "Add breakfast" | 🟡 a plus | Keep |
| 19 | Drag a card to another slot, Alt to copy | ✅ | Keep |
| 20 | Drag to reorder inside a slot, with a line where it lands | ❌ | Keep |
| 21 | Colour legend above the board | ❌ | Keep |

## Menus

| # | Block | App today | Advice |
|---|---|---|---|
| 22 | Card: edit, duplicate to, move to, eaten or planned, delete with confirmation | 🟡 in a dialog, no eaten | Keep |
| 23 | Card: "Cook once, eat twice" puts the same dish on the next day's lunch | ❌ | Keep |
| 24 | Day: add, duplicate to, fill its gaps, mark eaten, clear | ❌ | Keep |
| 25 | Copy week: last week here, this week to next week, choose a week | 🟡 last week only | Keep |
| 26 | Clear week, with a confirmation. Eaten meals stay | ❌ | Keep |

## Recipe drawer

| # | Block | App today | Advice |
|---|---|---|---|
| 27 | Drawer docked at the bottom, open at start on a tall screen | 🟡 on the side | Keep |
| 28 | Search and one filter per meal | 🟡 search only | Keep |
| 29 | Filters "High protein" (25% of the kcal) and "Under 20 min" | ❌ | Keep |
| 30 | Filter "Veggie" | ❌ | Later, see D2 |
| 31 | Drag a recipe onto a slot | ✅ | Keep |
| 32 | Without a mouse: Enter on a recipe, then pick a slot | ❌ | Keep |

## Suggestions, dialogs and messages

| # | Block | App today | Advice |
|---|---|---|---|
| 33 | Suggestions shown on the board as dashed cards, accepted one by one or all at once | 🟡 a list with checkboxes | Keep |
| 34 | The effect of the suggestions on the ribbon and the gauges | ❌ | Keep |
| 35 | Empty week: "Copy Week 42" or "Draft the week" | ❌ | Keep |
| 36 | Add or edit dialog: like Today's, plus the day | 🟡 another dialog | Keep, Today's dialog |
| 37 | Replace a recipe with another one from the edit dialog | ❌ | Keep |
| 38 | Copy a week dialog: 4 weeks to choose from, preview, merge or replace | 🟡 merge or replace only | Keep |
| 39 | Grocery dialog: from today or the whole week, items, meals, estimate, spend per category | 🟡 no categories, no meal count | Keep |
| 40 | Palette with the page's commands | ❌ | Keep |
| 41 | Message after each action, with Undo | ❌ | Keep |

## In the app, not in the prototype

| # | Feature | Advice |
|---|---|---|
| A | The grocery dialog says what changes when a list already exists | Keep, as one line |
| B | A day can be selected, and Add meal uses it | Drop: the dialog asks for the day |
| C | Without targets, the page says to set them | Keep |

## How a change is saved

Every action builds one list: the entries to put and the ids to remove ([`changes.ts`](../../apps/web/src/pages/plan/changes.ts)). `POST /api/plans/changes` saves it in one go, in any week. **Undo sends the opposite list.**

```mermaid
flowchart LR
    action["Drag, menu, dialog"] --> list["put + remove"]
    list --> api["POST /plans/changes"]
    api --> toast["Message with Undo"]
    toast -. "the opposite list" .-> api
```

## Added by the owner

**Compact view**, 22 Dec 2026: a button above the board. A recipe shows only its name and its macro bar, so the week fits on one screen. The browser remembers it.

## Differences with the prototype

- The add dialog is the one of Today, with the day and the drawings: shorter quantities, no cooking time in the list.
- A recipe has one meal, so the "For lunch" group is shorter.
- The grocery dialog doesn't say how many packs.
- Cards don't glide to their new place. They light up. The browser draws the card that is dragged.

## Where the figures come from

| Block | Source |
|---|---|
| Drawings | `drawing` on the recipe: a dish and three colours, like `bowl white berry grain`. There are 17 dishes: the Recipes prototype adds the pancakes. Without one, the meal's drawing |
| Groceries | The preview of the whole week's list, without what is at home |
| "Fill 3 gaps" | The suggestions, from today on |
| Advice line | [`advice.ts`](../../apps/web/src/pages/plan/advice.ts), the first rule that applies |

One advice differs from the prototype: it says "Balanced week" even when past days missed the goal. The app lists those days: "**4 of 7 days on target.** Under: Tue, Sat."

## To clean up in step 5

`POST /plans/:week/suggestions` and `/copy-from/:otherWeek` have no caller left: `/plans/changes` does both.
