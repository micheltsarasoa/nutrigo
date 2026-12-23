# Data model

One SQLite file, 16 tables, one user. The code is [`schema.ts`](../../apps/api/src/db/schema.ts).

**Changed the schema?** Run `npm run docs:data-model`. The diagrams below are drawn from the code, and a test fails if they are out of date.

## The big picture

Read it left to right: ingredients make recipes, recipes fill the week, the week makes the grocery list.

```mermaid
flowchart LR
    ingredient["🥕 ingredient<br/>values per 100 g, price per pack"]
    recipe["🍲 recipe<br/>ingredients, steps, tools"]
    meal["📅 meal_entry<br/>planned, then eaten"]
    list["🛒 shopping_list<br/>one per week"]
    targets["🎯 targets<br/>daily goals"]
    stock["🧊 stock<br/>what is at home"]
    ciqual["📚 ciqual_food<br/>French reference table"]

    ciqual -. "copied on import" .-> ingredient
    ingredient --> recipe
    recipe --> meal
    ingredient -- "eaten on its own" --> meal
    meal -- "adds up to" --> list
    ingredient --> stock
    meal -- "eaten: takes out" --> stock
    targets -. "compared with" .-> meal
```

## How to read the diagrams

| Mark | Meaning |
|---|---|
| `PK` | Identifies the row |
| `FK` | Points to another table |
| `UK` | No two rows share this value |
| `optional` | Can be empty |
| `\|\|--o{` | One parent, any number of children |
| `\|\|--o\|` | One parent, one child at most |
| `\|o--o{` | Any number of children, and a child can have no parent |

## Recipes

A recipe is a list of ingredients with quantities, plus ordered steps and tools.

<!-- er:recipes -->
```mermaid
erDiagram
    ingredient {
        integer id PK
        text name
        text second_name "optional"
        text category
        text source
        text external_id "optional"
        real kcal_100g
        real carbs_100g
        real protein_100g
        real fat_100g
        real fibre_100g "optional"
        real sugars_100g "optional"
        real sodium_mg_100g "optional"
        text default_unit
        real grams_per_unit "optional"
        real portion_g "optional"
        integer price_cents "optional"
        real price_pack_qty "optional"
        text price_pack_unit "optional"
        text archived_at "optional"
        text updated_at
    }
    recipe {
        integer id PK
        text name
        text description "optional"
        text meal_types
        integer is_veggie
        integer servings
        text difficulty "optional"
        integer prep_min "optional"
        integer cook_min "optional"
        integer rating "optional"
        text notes_md "optional"
        text photo_path "optional"
        text drawing "optional"
        text last_cooked "optional"
        text archived_at "optional"
        integer favourite
        text updated_at
    }
    recipe ||--o{ recipe_ingredient : "recipe_id"
    ingredient ||--o{ recipe_ingredient : "ingredient_id"
    recipe_ingredient {
        integer recipe_id PK, FK
        integer ingredient_id PK, FK
        real quantity
        text unit
        integer position
    }
    recipe ||--o{ recipe_step : "recipe_id"
    recipe_step {
        integer id PK
        integer recipe_id FK
        integer position
        text title
        text body
    }
    recipe ||--o{ recipe_tool : "recipe_id"
    recipe_tool {
        integer id PK
        integer recipe_id FK
        integer position
        text name
    }
```
<!-- /er -->

- Nutrition is stored **per 100 g on the ingredient** and computed for recipes. It is never stored twice.
- The health score is computed too.
- Deleting a recipe deletes its lines, steps and tools. An ingredient used by a recipe can't be deleted.
- `archived_at` hides a deleted recipe: the diary keeps it, and Undo can bring it back ([ADR-0019](adr/0019-hide-deleted-recipes.md)).

## Plan and diary

The plan and the diary are the same rows. Eating a planned meal fills `eaten_at`.

<!-- er:diary -->
```mermaid
erDiagram
    plan_week {
        text iso_week PK
    }
    plan_week ||--o{ meal_entry : "iso_week"
    recipe |o--o{ meal_entry : "recipe_id"
    ingredient |o--o{ meal_entry : "ingredient_id"
    meal_entry {
        integer id PK
        text iso_week FK
        text date
        text slot
        integer recipe_id FK "optional"
        integer ingredient_id FK "optional"
        real servings
        integer position
        real eaten_servings "optional"
        text eaten_at "optional"
    }
```
<!-- /er -->

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Planned: add to a day
    Planned --> Eaten: tick
    Eaten --> Planned: untick
    Planned --> [*]: remove
```

- An entry is **either** a recipe **or** an ingredient, never both.
- `servings` means servings for a recipe and **grams for an ingredient**.
- `slot` is `breakfast`, `lunch`, `snack` or `dinner`.

## Groceries

One list per week, built from the plan. Items added by hand have no `ingredient_id`.

<!-- er:groceries -->
```mermaid
erDiagram
    plan_week ||--o| shopping_list : "iso_week"
    shopping_list {
        integer id PK
        text iso_week FK, UK
        text generated_at
        text scope
        text plan "optional"
        text needs "optional"
        text in_full
    }
    shopping_list ||--o{ shopping_item : "list_id"
    ingredient |o--o{ shopping_item : "ingredient_id"
    shopping_item {
        integer id PK
        integer list_id FK
        integer ingredient_id FK "optional"
        text label
        text category
        real quantity "optional"
        real plan_quantity "optional"
        text unit "optional"
        text note "optional"
        integer est_cost_cents "optional"
        integer actual_cost_cents "optional"
        text purchased_at "optional"
        text client_id "optional"
        integer at_home
        integer removed
        text put_away_at "optional"
        text updated_at
    }
```
<!-- /er -->

- Prices are whole **cents**, in EUR.
- `est_cost_cents` follows the price and the quantity for this week and the next ones. Past weeks don't move.
- `quantity` is what to buy, `plan_quantity` what the plan asks for. The difference is the owner's, and survives Regenerate.
- `shopping_list.plan` is a copy of the planned meals when the list was built, to say what changed since.
- `removed` hides an item until the next generation, so it can be undone.
- `updated_at` decides which edit wins after working offline: the latest one.
- `client_id` stops an item added offline from being added twice.

## Fridge

What is at home, in grams ([ADR-0021](adr/0021-fridge-stock.md)).

<!-- er:fridge -->
```mermaid
erDiagram
    ingredient ||--o{ stock : "ingredient_id"
    stock {
        integer ingredient_id PK, FK
        text place PK
        real grams
        text use_by "optional"
    }
    ingredient ||--o{ stock_use : "ingredient_id"
    stock_use {
        integer meal_entry_id PK
        integer ingredient_id PK, FK
        text place PK
        real grams
        text use_by "optional"
    }
```
<!-- /er -->

- One row per food and place, with one amount and one optional use-by date. A food that is finished has no row.
- `stock_use` holds what each eaten meal took, so unticking it puts the same thing back.
- `meal_entry_id` is not a foreign key: some changes replace a meal by a row with the same id.

## Tables on their own

<!-- er:standalone -->
```mermaid
erDiagram
    targets {
        integer id PK
        real kcal
        real carbs_g "optional"
        real protein_g "optional"
        real fat_g "optional"
    }
    target_version {
        integer id PK
        text saved_at
        real kcal "optional"
        real carbs_g "optional"
        real protein_g "optional"
        real fat_g "optional"
        text note "optional"
    }
    settings {
        integer id PK
        text locale
        integer source_ciqual
        integer source_off
        text ai_provider
        text ai_model "optional"
        integer ai_monthly_cap_cents "optional"
        integer subtracts_stock
    }
    ciqual_food {
        text external_id PK
        text name
        text search_name
        text category
        real kcal_100g "optional"
        real carbs_100g "optional"
        real protein_100g "optional"
        real fat_100g "optional"
        real fibre_100g "optional"
        real sugars_100g "optional"
        real sodium_mg_100g "optional"
    }
    meta {
        text key PK
        text value
    }
```
<!-- /er -->

| Table | Holds |
|---|---|
| `targets` | Today's goals. Always one row |
| `target_version` | Each saved version of the goals, for the history |
| `settings` | Number format, nutrition sources, AI choice. Always one row. API keys are never stored |
| `ciqual_food` | Read-only French food table, filled by a migration ([ADR-0011](adr/0011-nutrition-sources-off-ciqual.md)) |
| `meta` | Proof that migrations ran, read by `/api/health` |

## Conventions

| Topic | Rule |
|---|---|
| Dates | Text: `2026-10-23`. Weeks: `2026-W43`, starting on Monday |
| Users | No user table: one user ([ADR-0002](adr/0002-no-auth-edge-protection.md)) |
| Connection | `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000` |

## Change the schema

1. Edit `apps/api/src/db/schema.ts`.
2. Run `npm run db:generate` and read the SQL it writes.
3. Run `npm run docs:data-model`.
4. Run `npm test`. The migrations run on an empty database and on one from the previous release.

Migrations run when the API starts and only go forward. Backups: [release.md](../process/release.md).
