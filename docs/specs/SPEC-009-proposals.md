# SPEC-009 — NutriGo Proposals

The six proposals are the visual reference for the local v1.0. This spec extends the existing recipes, meal planning, diary, grocery and settings specs.

- **AC-1** Switch between the six desktop pages or open the keyboard command palette. Common UI follows the existing design tokens and atomic design. The workspace template composes its shell and picker.
- **AC-2** Search CIQUAL by name and Open Food Facts by name or barcode. Review the source and per-100 g values, supply any missing required values, then save explicitly. Manual entry remains available. CIQUAL data comes from [Anses, Table Ciqual 2025, Licence Ouverte Etalab 2.0](https://doi.org/10.57745/RDMHWY). Product data is attributed to [Open Food Facts](https://world.openfoodfacts.org/).
- **AC-3** Browse recipe nutrition and favourites, preview a portion before adding it, edit ingredient values, compare ingredients, and preview the active recipes affected by a replacement. Replacing an ingredient is atomic. Recipe deletion keeps consumed entries under ADR-0017.
- **AC-4** Record an ingredient by weight or a recipe by servings. A diary entry for today or a past day is consumed on creation. A future entry is planned. Generate a grocery preview for the whole week or the remaining uneaten meals. Local suggestions fill free slots only after confirmation.
- **AC-5** Preview the grocery changes, keep purchased items and prices, mark items available at home, and use the store view at 390 px. Queued adds and edits survive closing the tab offline. A repeated add with the same client identifier returns the existing item. Spending reports distinguish actual prices from estimates.
- **AC-6** Preview a target preset, edit macros in grams or percent, use saved energy targets for the week comparison, and restore an earlier version as a new save. Show the real database and backup status in diagnostics. The theme is stored per device and nutrition-source availability in SQLite.
- **AC-7** Show consumed calories and the remaining planned portion separately in the weekly chart, the daily ring and the macro bars. Past days contribute consumed portions to the chart. The current and future days also include uneaten portions.
- **AC-8** Plot recipes with labelled kcal and protein axes, a meal legend and a region for 300–700 kcal and at least 20 g of protein. Place carbs, protein and fat at their matching triangle vertices. Show ingredient price per 100 g, price per 10 g of protein and active recipe count when available.
- **AC-9** Filter groceries by name on the phone and keep Add item visible while scrolling. Prompt for review when recalculated items change. Compare paid and estimated prices for purchased items with both prices and a positive estimate.
- **AC-10** Show the weekly plan against a band within 5% of the daily goal, with filled and free slots per day. Add a saved recipe by dragging it from the recipe drawer or by selecting the day, recipe and meal with the keyboard.
- **AC-11** Identify a saved target and an unsaved draft, show each macro's contribution to energy, and show how far total macro energy is from the calorie target.

Desktop layouts are validated at 1280 and 1440 px. The shopping workflow is also validated at 390 px. Local quality checks run under ADR-0015. Railway and AI-assisted features have their own later milestones.

## Visual reference

Use the attached `NutriGo _ Proposals.zip` as the layout reference for the six product routes. Its HTML files supply the olive canvas, Bricolage Grotesque display face, orbit mark and dish illustrations. The shared `Workspace`, `PageHeader` and `FeaturePanel` carry those choices into React. The hero content uses the app's saved data. The desktop sidebar shows the saved targets and the phone navigation follows the compact top strip in the archive.
