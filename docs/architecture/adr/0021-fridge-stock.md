# ADR-0021: A Fridge page and a stock, before v1.0.0

- Status: Accepted (2026-12-23)
- Date: 2026-12-23
- Deciders: Owner
- Amends: [ADR-0014](0014-mvp-scope-s1-s4.md), for the scope of v1.0.0

## Context
The prototypes of 22 Dec 2026 add a seventh page. It compares what is at home with the week's meals. The app only knew "at home" as a mark on a grocery item.

## Decision
1. The Fridge page and its links with the other pages are part of v1.0.0. The scope is in [`docs/pages/fridge.md`](../../pages/fridge.md).
2. `stock` holds one amount in grams and one optional use-by date per ingredient and place. The places are fixed: fridge, freezer, pantry. A finished food has no row, and there is no history.
3. An eaten meal takes its food out at once, the soonest date first. `stock_use` keeps what it took, so Undo gives back the same thing. The server does it for every change of the plan.
4. The server saves the stock and the meals. The browser works out what is covered and what to buy, with `coverage` in `packages/shared`.
5. The stock starts empty. Meals already eaten take nothing out, and give nothing back.
6. The stock replaces the rule "at home on the last list, at home on the next one" (Groceries D2). Lists already made don't change.
7. The stock needs the network. Ticking a grocery item still works offline.

## Consequences
- A meal can need more than there is: it takes what is left, without an error.
- A meal eaten before the update, then deleted and put back with Undo, takes its food out like a new one.
- A piece without a weight in grams can't be counted. A recipe already refuses it.
- The server subtracts the stock from the grocery list, each time the list is read. A list made before the update waits until the owner regenerates it. `shopping_list.needs` keeps what the plan asked for, so a change of the stock doesn't look like a change of the plan.
- Food put away stays in `shopping_item`, with `put_away_at`: the spending still counts it.
