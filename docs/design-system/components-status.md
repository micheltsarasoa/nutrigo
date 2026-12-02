# Component status

Every component that has, or will have, a `/playground/<level>/<name>` page. **Read this before building any component**, and update it in the same commit that changes a component's status.

## Rules

1. **Never delete a playground element** (component, `.playground.tsx`, baseline) unless the owner asks.
2. **Push on creation.** A component's branch and draft PR go to GitHub as soon as its first file exists. Work that lives only in a session's container is lost when the session ends.
3. **Check before building.** Look here and at the open branches first. If the component exists (on `main` or on a branch), continue from it; never rebuild it.
4. A playground page shows on the deployed app only once its PR is merged. Until then it lives on its branch.

## Statuses

| Status | Meaning |
|---|---|
| `later` | Planned, not started |
| `draft` | Work started, pushed to its branch |
| `done` | Merged to `main` with its visual baseline |

## Atoms

| Component | Issue | Branch / PR | Status |
|---|---|---|---|
| Icon | #19, #130 | main; #131 adds prep and cook | `done` |
| Logo | #20 | main | `done` |
| Button | #21, #156 | main (44 px md hit area since #157) | `done` |
| Pill | #22 | main | `done` |
| IconBadge | #23 | main | `done` |
| SearchField | #24 | main (16 px since #125) | `done` |
| ProgressBar | #25 | main | `done` |
| Stepper | #26, #175 | main; #176 adds the green variant | `done` |
| StarRating | #27 | main | `done` |
| MealCheck | #28 | main | `done` |
| SelectPill | #29 | main (16 px since #125) | `done` |
| NavLink | #30 | main | `done` |
| Card | #31 | main | `done` |
| Field | #88 | #116 | `done` |
| Select | #89 | #117 | `done` |
| Segmented | #90 | #118 | `done` |
| FilterTabs | #91 | #119 | `done` |
| IconButton | #92 | #124 | `done` |
| MoneyField | #248 | #277 | `draft` |
| Checkbox | #247 | #279 | `draft` |

## Molecules

| Component | Issue | Branch / PR | Status |
|---|---|---|---|
| MenuListItem | #93 | #140 | `done` |
| MetaRow | #94 | #128; #131 switches prep and cook to their icons | `done` |
| MacroTile | #95 | #129 | `done` |
| IngredientRow | #96 | #138 | `done` |
| RecipeStep | #97 | #137 | `done` |
| ToolItem | #98 | #133, #136 | `done` |
| NoteItem | #99 | #135 | `done` |
| NutritionRow | #100 | #132, #134 | `done` |
| PhotoOrPlaceholder | #101 | #139 | `done` |
| SettingRow | #102 | #141 | `done` |
| WeekNav | #195 | #203 | `done` |
| DayHead | #196 | #203 | `done` |
| MealMiniCard | #197 | #203 | `done` |
| MealAddSlot | #198 | #203 | `done` |
| GroceryRow | #249 | #280 | `draft` |
| CheckRow | #250 | #281 | `draft` |
| MacroBar | #212 | #223 | `done` |
| MealItem | #213 | #228 | `done` |
| ServingsPrompt | #214 | #227 | `done` |
| PageHeader | SPEC-009 | #301 | `draft` |
| ActionList | SPEC-009 | v1 integration | `draft` |
| KpiCard | #251 | #282 | `draft` |
| OfflineBanner | #252 | #283 | `draft` |
| Legend | #253 | #284 | `draft` |

## Organisms

| Component | Issue | Branch / PR | Status |
|---|---|---|---|
| AppShell | – (#62, #65) | main | `done` |
| AppShell: settings entry | #108 | #151 | `done` |
| RecipeList | #103 | #143 | `done` |
| RecipeDetail | #104, #175 | #146; #176 makes it 3 columns | `done` |
| RecipeEditor | #105 | #147 | `done` |
| IngredientEditor | #106, #156, #246 | #148 (44 px Delete hit area since #157); #278 adds the price per pack | `done` |
| IngredientList | #169 | #170 | `done` |
| SettingsDialog | #107 | #149, #150 | `done` |
| MealPlanGrid | #199 | #203 | `done` |
| RecipePicker | #200 | #203 | `done` |
| MealActionsMenu | #201 | #203 | `done` |
| Ring | #215 | #224 | `done` |
| ColumnChart | #217 | #229 | `done` |
| CaloriesCard | #216 | #226 | `done` |
| TargetsForm | #218 | #225 | `done` |
| FeaturePanel | SPEC-009 | #301 | `draft` |
| SearchPicker | SPEC-009 | v1 integration | `draft` |
| GroceryPreview | SPEC-009 | v1 integration | `draft` |
| NutritionPlot | SPEC-009 | v1 integration | `draft` |
| GroceryTable | #254 | #285 | `draft` |
| GroceryList | #255 | #286 | `draft` |
| Donut | #256 | #287 | `draft` |
| StackedBar | #257 | #288 | `draft` |
| ChartTable | #258 | #289 | `draft` |
| SpendChart | #260 | #291 | `draft` |

## Pages

| Page | Issue | Branch / PR | Status |
|---|---|---|---|
| PlanPage | #202 | #203 | `done` |
| TodayPage | #219 | #236 | `done` |
| TargetsPage | #220 | #234 | `done` |
