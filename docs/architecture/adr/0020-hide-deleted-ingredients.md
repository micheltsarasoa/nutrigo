# ADR-0020: The app hides a deleted ingredient, so Undo can bring it back

- Status: Accepted (2026-12-23)
- Date: 2026-12-23
- Deciders: Owner
- Follows: [ADR-0019](0019-hide-deleted-recipes.md), for ingredients

## Context
The Ingredients prototype offers Undo after a delete, for one ingredient or several. The app erased the row, and refused when the diary, a grocery list or a deleted recipe used it.

## Decision
1. Delete calls `PUT /api/ingredients/archived { ids, archived: true }`. It hides the ingredients (`archived_at`). Undo calls it with `archived: false`.
2. Only a recipe that still exists blocks it. Then none of them is hidden, and the answer names the recipes.
3. Nothing else changes: planned meals, the diary and grocery lists keep the ingredient. It is no longer offered.
4. A hidden ingredient frees its name. It can't come back while another ingredient has that name.
5. `DELETE /api/ingredients/:id` stays as it was. The app will only use it to undo "Create", "Duplicate" and "Import".

## Consequences
- Hidden ingredients stay in the database, without a list of them.
- A deleted recipe brought back after its ingredient was hidden still works: it keeps its values.
