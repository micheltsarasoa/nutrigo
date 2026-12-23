# Frontend

React, TypeScript and Vite, installable as a PWA. No router library, no state library ([ADR-0012](adr/0012-native-routing-and-vite-plugin-pwa.md)).

## Folders

| Folder or file | Holds |
|---|---|
| `src/app.tsx` | `ROUTES`: which URL shows which page |
| `src/shell/` | What every page shares: sidebar, shortcuts, command palette |
| `src/pages/` | The pages. They load and save the data. A ported page has its own folder, like `today/` |
| `src/design-system/` | Shared components. They only take props |
| `src/prototype.css` | The prototype's colours, fonts and sizes |
| `src/sync-queue.ts` | Grocery edits made offline |
| `src/playground/` | `/playground`: shared components with all their states |

## From URL to screen

```mermaid
flowchart LR
    url["/plan/2026-W43"] --> routes["app.tsx<br/>ROUTES"]
    routes --> shell["shell/Shell.tsx<br/>sidebar"]
    shell --> page["pages/plan/PlanPage.tsx"]
    page -- "fetch" --> api["/api/plans/…"]
    page --> components["design-system/"]
```

## Common tasks

**Add a page**

1. Create `src/pages/NamePage.tsx`. It renders its own `<main>`.
2. Add a line to `ROUTES` in `app.tsx`.
3. Add it to `NAV` in `shell/nav.ts` if it belongs in the sidebar.

**Add a keyboard shortcut**

1. Put `aria-keyshortcuts="N"` on the page's button. Pressing N now clicks it.
2. Add it to the page's `shortcuts` in `shell/nav.ts`, so the sidebar shows it.

**Port a block of the prototype**

1. Use the shared pieces of `shell/ui.module.css` (buttons, pills) and `shell/FoodThumb.tsx`.
2. Copy the block's CSS into the page's `.module.css`. The variable names already exist in `prototype.css`.
3. Run `npm run compare -- today` until it lists 0 open differences ([how](../how-we-work.md#check-the-look)).

## Two sets of variables, for now

| Set | Used by |
|---|---|
| `prototype.css` (`--ink`, `--surface`…) | The shell and every ported page |
| `design-system/tokens.css` (`--color-neutral-ink`…) | Older components |

`Shell.module.css` links the second set to the first. That link disappears when the six pages are ported.

## Widths

| Width | Sidebar |
|---|---|
| Over 900 px | Full column, 236 px |
| 641 to 900 px | Icons only, 72 px |
| Up to 640 px | Bar at the top |

## Playground

- `/playground` exists in development and preview builds, never in production.
- Each `Name.playground.tsx` exports `{ title, level, states }` and is found automatically.
- Lower levels never import higher ones: atoms, molecules, organisms, pages. ESLint checks it.
