# Groceries

Prototype: [`groceries.html`](../../design/proposals/groceries.html). Code: `apps/web/src/pages/groceries/`. Method: [how-we-work.md](../how-we-work.md).

| Step | Status |
|---|---|
| 1 Scope | Approved on 22 Dec 2026, as advised below |
| 2 Look | Approved on 22 Dec 2026 |
| 3 Data | Done on 23 Dec 2026 |
| 4 Interactions | Done on 23 Dec 2026 |
| 5 Lock | Accepted on 23 Dec 2026 |

"App today" is the app before this work: ✅ works, 🟡 partly, ❌ missing.

## Decisions

The owner took the five advices on 22 Dec 2026.

| # | Question | Advice |
|---|---|---|
| D1 | You change 180 g to 250 g, then regenerate. The app goes back to the plan's quantity. The prototype keeps your +70 g | Keep your change, saved next to the plan's quantity |
| D2 | Oil, honey and flour start "at home" in the prototype, from a fixed list. The app starts with everything to buy | What was at home on the last list starts at home on the next one. No new setting. Replaced by the stock, 23 Dec 2026 ([ADR-0021](../architecture/adr/0021-fridge-stock.md)) |
| D3 | The app fixes the estimate when the list is made. The prototype recalculates it when a quantity or a price changes | Recalculate this week's list and the next ones. Past weeks don't move |
| D4 | The prototype names the meals that changed since the list was made ("Sat lunch"). The app doesn't remember that plan | Save a copy of the planned meals with the list |
| D5 | Same item changed on two devices, one of them offline. The prototype shows both versions and lets you choose. In the app the newest wins, silently | Later: rare with one user, and the newest is nearly always right |

## Top bar

| # | Block | App today | Advice |
|---|---|---|---|
| 1 | Previous and next week, and a menu of weeks with their progress | 🟡 no menu | Keep |
| 2 | Search in the bar (`/`): name, second name, note, category | 🟡 name only, in the table | Keep |
| 3 | Commands, Store mode (S) and Add item (A) buttons | 🟡 no commands | Keep |
| 4 | "Offline" switch that pretends the connection is lost | ❌ | Drop: a demo tool. The app sees the real connection |

## Green card

| # | Block | App today | Advice |
|---|---|---|---|
| 5 | Receipt: aisles, estimate, paid, still to buy | 🟡 simpler | Keep |
| 6 | Basket ring, and a paid and to-buy bar with a mark at the estimate | ❌ | Keep |
| 7 | Four figures against last week: cost, items, kcal, paid vs estimate | 🟡 no kcal | Keep |
| 8 | Estimate by aisle. A click filters the list | 🟡 no click | Keep |
| 9 | Advice with one button: trim a pack, add a price, use a leftover | ❌ | Keep |

## Shopping list

| # | Block | App today | Advice |
|---|---|---|---|
| 10 | Grouped by aisle, with progress and cost per aisle | ❌ | Keep |
| 11 | Row: picture, second name, "Manual", "New", "No longer in plan" | 🟡 no picture | Keep |
| 12 | Quantity with − and +, and "≈ 3 eggs" | 🟡 no hint | Keep, see D1 |
| 13 | "Needed for": the recipes. A click lists the meals and the sum | ❌ | Keep |
| 14 | kcal of the item | ❌ | Keep |
| 15 | Estimate with its packs, "2 packs of 500 g", in orange when most is left over | 🟡 amount only | Keep, see D3 |
| 16 | Tick, then type the price paid | ✅ | Keep. The cursor goes to the price by itself |
| 17 | Status: pending, purchased, at home, waiting to sync | 🟡 | Keep |
| 18 | One tab per category, and "Hide purchased" (H) | 🟡 tabs only | Keep |
| 19 | Sort: aisle, name, cost, quantity, to buy first | 🟡 3 of 5 | Keep |
| 20 | Select several rows: purchased, pending, at home, delete | 🟡 a separate list, no delete | Keep |
| 21 | Keyboard: arrows, Space, P for the price, + and −, E, Del | ❌ | Keep |
| 22 | Bottom line: estimated, paid, still to buy | ❌ | Keep |
| 23 | Rename one of your items with a double-click | ❌ | Drop: Edit does it (25) |

## Menus and dialogs

| # | Block | App today | Advice |
|---|---|---|---|
| 24 | Row menu: price paid, at home, plan's quantity, planned meals, delete | ❌ | Keep |
| 25 | Add or edit your own item: price, note, "pack" unit, a match with your ingredients | 🟡 add only; no price, note or pack | Keep |
| 26 | Price and size of a pack, from the list | ❌ in Ingredients only | Keep, see D3 |
| 27 | Banner "The plan changed", and Regenerate (R) with what is added, changed, kept and removed | 🟡 counts only | Keep, see D4 |
| 28 | Copy as text: what is left, the whole list, or names only | 🟡 what is left | Keep |
| 29 | Palette: commands, find an item, "Add “lait” to the list" | ❌ | Keep |
| 30 | Message after each action, with Undo | ❌ | Keep |

## Store mode

| # | Block | App today | Advice |
|---|---|---|---|
| 31 | Full screen: ring, money, aisles to jump to, large rows | 🟡 the same list, without the card | Keep |
| 32 | Price asked after each tick: "Same as estimate", save or skip | ❌ | Keep |
| 33 | End screen: paid, estimate, minutes, and confetti | ❌ | Keep |

## Offline, and weeks without a list

| # | Block | App today | Advice |
|---|---|---|---|
| 34 | Ticks and items saved on the device, then sent. A banner shows how many | ✅ another look | Keep |
| 35 | Same item changed on two devices: choose a version | ❌ | Later, see D5 |
| 36 | Plan without a list: items, estimate and kcal, then Generate | 🟡 the button only | Keep |
| 37 | No plan: open the plan, or copy this week's | 🟡 open only | Keep |

## Spending insights

| # | Block | App today | Advice |
|---|---|---|---|
| 38 | Below the list, on the same page | 🟡 on their own page | Keep. The old page goes away |
| 39 | Weekly spend: 8 columns, paid, estimate hatched, average | 🟡 no average | Keep |
| 40 | By category: ring, this week or 8 weeks. A click filters the list | 🟡 8 weeks, legend cut off | Keep |
| 41 | Estimate accuracy, biggest items, what the food costs: charts | 🟡 tables | Keep |
| 42 | Chart or table, on each card | ❌ | Keep |

## In the app, not in the prototype

| # | Feature | Advice |
|---|---|---|
| A | A list for "from today" only, chosen in Meal plan | Keep. The page says it in the line under the title |
| B | Loading and error messages, with "Try again" | Keep |

## How a change is saved

The list works without a network. Every action is a patch on some items ([`use-grocery-actions.ts`](../../apps/web/src/pages/groceries/use-grocery-actions.ts)). **Undo sends the opposite patch.**

```mermaid
flowchart LR
    action["Tick, price, menu, key"] --> queue["Queue on the device"]
    queue --> page["The page shows it at once"]
    queue -- "when the network allows" --> api["PATCH …/items"]
    api --> newest["The newest change wins"]
```

A deleted item is only hidden. The next Regenerate removes it for good.

## Where the figures come from

| Block | Source |
|---|---|
| Packs, kcal, "≈ 3 pieces", left over | Computed in the page from the item's ingredient (`food`), so they follow each click |
| Estimate | Stored. It follows the price and the quantity this week and after. Past weeks don't move |
| "+70 g on top of the plan" | `quantity` − `planQuantity` |
| "Needed for" and "The plan changed" | A copy of the planned meals, saved with the list |
| Advice line | [`advice.ts`](../../apps/web/src/pages/groceries/advice.ts), the first rule that applies |
| Insights | `GET /api/spending`, the last 8 weeks up to this one |
| Second names ("blueberries") | `ingredient.second_name`. Only the demo has some: the Ingredients page will let you type them |

## Differences with the prototype

- Pieces are always "pieces", never "eggs".
- The receipt doesn't say which device built the list.
- "No longer in plan" shows as soon as the plan changes, not after the update.
- Generate and Regenerate have no Undo. Regenerate shows every change first.
- No window with all the shortcuts, no confetti, and no "cheapest protein" sentence. Rows don't glide to their new place.
- A price for a pack needs the network. Everything else in the list works offline.
- Below 1200 px, the list is still the phone list of before. Store mode is the new one.
