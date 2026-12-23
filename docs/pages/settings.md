# Targets & settings

Prototype: [`settings.html`](../../design/proposals/settings.html). Code: `apps/web/src/pages/settings/`. Method: [how-we-work.md](../how-we-work.md).

| Step | Status |
|---|---|
| 1 Scope | Approved on 23 Dec 2026, as advised below |
| 2 Look | Approved on 23 Dec 2026 |
| 3 Data | Done on 23 Dec 2026 |
| 4 Interactions | Done on 23 Dec 2026 |
| 5 Lock | Ready on 23 Dec 2026, to accept |

"App today" is the app before this work: ✅ works, 🟡 partly, ❌ missing.

## Decisions

The owner took the six advices on 23 Dec 2026.

| # | Question | Advice |
|---|---|---|
| D1 | The prototype has an AI section: provider, model, monthly cap, spend. The app has no AI, and the plan puts it after v1.0.0, only if needed | Later. No AI tab, row or palette line until then: they would control nothing |
| D2 | "Clear targets" is in the prototype. The app can only replace them, and its history can't hold "no targets" | Add it, with Undo. The history keeps a "Targets cleared" line |
| D3 | Each version in the history has a note. The prototype writes some by hand ("Summer hikes in the Vercors"), but has no field to type one | Automatic notes only: "Edited on this page", "From Lean cut", "Restored from 28 Sep". Versions saved before stay without a note |
| D4 | The prototype asks for the three macros (0 is fine) and refuses under 800 or over 6000 kcal. In the app, a macro can stay empty and any kcal above 0 passes | The prototype's way. Targets already saved with an empty macro still show; the field is asked at the next save |
| D5 | The prototype shows "Daily at 03:00 · 30 kept". The app makes a backup only when you run `npm run db:backup` | Show the real backups: the days that have one, the latest, how many are kept. No "Daily at 03:00". Automatic backups stay in v1.1.0 |
| D6 | In the settings, "Try a search" shows CIQUAL and Open Food Facts merged in one ranked list. The import dialog we accepted has one tab per source | Keep the two switches, drop the trial search. The side shows which tabs the import dialog will have |

## Top bar

| # | Block | App today | Advice |
|---|---|---|---|
| 1 | Line under the title: "Saved 20 Oct · 2 200 kcal a day" | 🟡 no date | Keep |
| 2 | Number format chip (`fr-FR`, 1 240, 57,40 €), opens the settings | ❌ | Keep |
| 3 | Commands button | ❌ | Keep |
| 4 | Settings (S) | 🟡 no key | Keep |
| 5 | Save targets (Ctrl + S), "Saved" when nothing changed | 🟡 in the form, no key | Keep |

## Green card: design your day

| # | Block | App today | Advice |
|---|---|---|---|
| 6 | State: saved, unsaved draft, preview, not set; "Back to saved" | 🟡 two states | Keep |
| 7 | Grams or % of kcal (M), remembered on the device | 🟡 not remembered, no key | Keep |
| 8 | Ring: kcal of each macro, what is missing or over, saved targets in thin lines, legend | 🟡 simple ring | Keep |
| 9 | One line per target: field, slider with a mark at the saved value, result | 🟡 other look, no mark | Keep |
| 10 | − and + 50 kcal; ↑ ↓ in a field, Shift for bigger steps, Enter for the next field | ❌ | Keep |
| 11 | Reference range per macro (carbs 45–65%, protein 10–35%, fat 20–35%), ▲ ▼ outside it | ❌ | Keep |
| 12 | Balance check: do the macros add up to the kcal, with a bar | 🟡 a sentence and a bar | Keep |
| 13 | "Balance macros" (B, protein stays) and "Use … kcal" | ❌ | Keep |
| 14 | Error under each field | 🟡 other limits | Keep, see D4 |
| 15 | No targets yet: start from a preset or restore the last ones | ❌ | Keep |

## Presets and protein

| # | Block | App today | Advice |
|---|---|---|---|
| 16 | Four presets (1 to 4): kcal, split, a sentence, difference with the saved targets | 🟡 no sentence or difference | Keep |
| 17 | Preview in the green card, before → after per value, then "Apply to the draft" or Esc | 🟡 one line of text | Keep |
| 18 | Protein per kg: weight, never saved | ✅ other look | Keep |
| 19 | Scale from baseline to very high, with the draft and the saved value | ❌ | Keep |
| 20 | "Set protein to" 1.6, 2 or 2.2 g per kg | ❌ | Keep |

## Impact on the week

| # | Block | App today | Advice |
|---|---|---|---|
| 21 | Chart: kcal per day, eaten or planned, lines for draft and saved, ±10% band | 🟡 a folded table | Keep |
| 22 | Day details on hover or focus | ❌ | Keep |
| 23 | Four figures: days on target, over, under, average day; before → after | ❌ | Keep |
| 24 | A sentence with the biggest gap | ❌ | Keep |
| 25 | Coverage table: kcal and macros per day, coloured in five levels | ❌ | Keep |
| 26 | Compare with the draft or with the saved targets | ❌ | Keep |

## Target history

| # | Block | App today | Advice |
|---|---|---|---|
| 27 | Curve of the kcal target over time, lit with its line | ❌ | Keep |
| 28 | List: date, note, kcal, split, macros, difference with the one before | 🟡 date and kcal, folded | Keep, see D3 |
| 29 | Restore, with Undo | 🟡 a browser question, no Undo | Keep |
| 30 | Menu: preview, restore, copy as text, delete (never the current one) | ❌ | Keep |

## Cards at the bottom

| # | Block | App today | Advice |
|---|---|---|---|
| 31 | Settings card: number format, sources, AI, each with a button | 🟡 sources folded in the page | Keep, without AI (D1) |
| 32 | "On the Today page": small ring with the saved targets | ❌ | Keep |
| 33 | Clear targets, or restore the last ones | ❌ | Keep, see D2 |
| 34 | About: version, database and its size, latest backup, backups kept | 🟡 only in the diagnostics | Keep, with real values |
| 35 | 30 dots for the last 30 days of backups | ❌ | Keep, see D5 |
| 36 | Copy diagnostics; a window to copy by hand if the browser refuses | 🟡 text in the page | Keep, without AI |
| 37 | "How to restore" | ❌ | Keep |

## Dialogs and messages

| # | Block | App today | Advice |
|---|---|---|---|
| 38 | Settings, Display: two number formats, live preview before → after | 🟡 a list and an example | Keep |
| 39 | Settings, Nutrition sources: CIQUAL and Open Food Facts on or off, manual entry when both are off | 🟡 in the page | Keep |
| 40 | Settings, Nutrition sources: "Try a search" | ❌ | Drop, see D6 |
| 41 | Settings, AI: provider, model, key present, China warning, cap, spend of the month | ❌ | Later, see D1 |
| 42 | Settings: count of changes, one Save (Ctrl + S), "Bring back" after Cancel | 🟡 Save only | Keep |
| 43 | Bar at the bottom while targets are unsaved: what changed, Discard, Save | ❌ | Keep |
| 44 | "Leave with unsaved targets?" when going to another page | ❌ | Keep |
| 45 | Palette: commands, presets, versions to restore, settings | 🟡 the shared search only | Keep, without AI |
| 46 | Message after each action, with Undo | ❌ | Keep |
| 47 | Loading and error states, with "Try again" | 🟡 text only | Keep |
| 48 | Window with all the shortcuts (`?`) | ❌ | Drop, as on the other pages |
| 49 | Demo button and demo switches | ❌ | Drop: not part of the app |

## In the app, not in the prototype

| # | Feature | Advice |
|---|---|---|
| A | A second theme choice in the page | Drop: the sidebar already has it |

## Differences with the prototype

- No Demo button, no AI row.
- "20%" without a space, as on the other pages.
- The settings card says "one tab each in Import" instead of "merged, ranked" (D6).
- The backups line has no "Daily at 03:00" (D5). A day without a backup has a grey mark.
- Undo adds a line to the history ("Restored from 20 Oct") instead of removing one: the history only grows.
- The Settings window has no "What Save sends" (raw data for developers) and no AI line in its preview.
- "Nutrition sources" shows the tabs that Import will have (D6). A source that is off has no tab in Import.
- "Leave with unsaved targets?" also opens with the browser's Back button.
- Deleting a version is kept in the database at once; Undo puts it back.
- In the light theme, the preview bar has white buttons: the prototype draws them dark on dark, so they can't be seen.
- "Built" is the date of the web files that the server serves. In development there is none.

## Next step

**Branch:** `feat/settings`, on top of `feat/ingredients`. No PR.

The page is done, and waits for the owner. Then: one week of real use, and v1.0.0 (see [plan.md](../plan.md)).

**Same as the prototype, to decide:** in "Protein per kg", the mark of the scale can cover the sentence above it ("160 g of protein at 72 kg").

**The old `SettingsDialog`** of the design system is only in the playground now.
