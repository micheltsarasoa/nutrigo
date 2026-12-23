# ADR-0019: The app hides a deleted recipe, so Undo can bring it back

- Status: Accepted (2026-12-23)
- Date: 2026-12-23
- Deciders: Owner
- Amends: [ADR-0017](0017-delete-planned-recipe.md), for the Delete button of the app

## Context
The Recipes prototype offers Undo after a delete, for one recipe or several. ADR-0017 erases a recipe that was never eaten, so nothing is left to bring back.

## Decision
1. Delete calls `PUT /api/recipes/archived { ids, archived: true }`. In one transaction it hides the recipes (`archived_at`) and removes their meals not yet eaten. It answers with these meals.
2. Undo calls the same route with `archived: false`, then puts the meals back with `POST /api/plans/changes`.
3. `DELETE /api/recipes/:id` stays as in ADR-0017. The app only uses it to undo "Create" and "Duplicate".

## Consequences
- Hidden recipes stay in the database. An ingredient they use can't be deleted.
- No list of the deleted recipes: Undo lasts as long as its message, 5 seconds.
