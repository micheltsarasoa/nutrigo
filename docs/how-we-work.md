# How we work

## Build a page

| # | Step | Done when |
|---|---|---|
| 1 | **Scope.** List every block, dialog and action of the prototype page | The owner marked each one keep, later or drop |
| 2 | **Port the look.** Copy the prototype's HTML structure, class names and CSS into the page, with its demo data. No redesign, no new component. Then run `npm run compare -- <page>` | 0 open differences, and the owner accepts the side-by-side image at 1440 and 1280 px |
| 3 | **Connect the data.** Replace the demo data block by block; add an API field only when a block needs it | No demo value left in the page |
| 4 | **Interactions and states.** Dialogs, menus, shortcuts, then empty, loading, error, dark theme | Every "keep" item works |
| 5 | **Lock.** End-to-end test per main action, screenshot baseline, axe | Gates pass and the owner used the page |

The owner decides twice: after step 1 (scope) and after step 2 (look). Work stops there until the answer.

## Check the look

`npm run compare` measures; the owner judges. An AI model never decides from a screenshot that a page matches.

1. Fix every difference it lists.
2. A difference we want to keep goes in `scripts/compare-accepted.json`, with its reason.
3. Show the owner the image once, when 0 differences are open.

It measures the first visible element of each class: size, spacing, colours, font, icon. To measure a dialog or a menu, add how to open it to `OPENED` in `scripts/compare.mjs`. If the view saves something, add it to `SAVES` too. It measures the light theme at 1280 and 1440 px, and the dark theme at 1440 px. It doesn't see positions or hover.

## Components

- Reuse a component that already looks like the prototype. If it doesn't, the prototype wins: change it or write the block in the page.
- Extract a component when a **second page** needs it, never before. Page-only blocks live in the page's folder.
- The playground stays for shared components. New page blocks don't need a playground page.
- Existing playground elements are deleted only if the owner asks.

## Code

- The least code that works. A new runtime dependency needs an ADR.
- TypeScript strict, no `any`. Zod at the edges. Only pages and app-level hooks call the API.
- Colours and fonts come from tokens. Page CSS may keep the prototype's `px` values.

## Tests

| You change | You need |
|---|---|
| Logic in `packages/shared`, an API route, a bug | The failing test **first**, then the code |
| The look of a page | The side-by-side image, then a screenshot baseline |
| A page's behaviour | A Playwright test per main action, plus axe |

Coverage floors are in `vitest.config.js`. External services are always mocked. Never skip a test to get green.

**Baselines** are Linux renders. Add a page's views to `VIEWS` in `apps/web/e2e/pages.spec.ts`, or a shared component's slug to `APPROVED` in `playground.spec.ts`. Run `npm run build`, then in `apps/web`: `CI=1 npx playwright test <file> --update-snapshots=missing`. Check the images by eye before committing.

## Known traps

- **Checks:** compare one page at a time, never while tests run. In the cloud, set `CHROMIUM_PATH=/opt/pw-browsers/chromium`, and give long commands 10 minutes.
- **A server left open** blocks its port (4174 to 4190).
- **Playwright clicks:** while a menu opens, it may scroll and click beside it. Wait for the first item to have the focus, then press Enter.
- **Captures:** a full-page capture may draw a list again. Hide a changing text with a style rule, not on the element.
- **e2e clean-up:** delete recipes with `?unplan=true`. A hidden recipe blocks the deletion of its ingredients.
- **CSS modules:** to change a class of another module, add your own class and select `div.name`, so the order of the files doesn't matter.
- **Memory:** the comparison takes six views at a time. More at once stops the browser.
- **Schemas** given to `useApi` are made outside the component, or it loads forever.
- The 98 playground captures are out of date. Don't update them without the owner's agreement.

## Git and issues

- Step 1 writes the list in `docs/pages/<page>.md`. One issue per page links to it. One branch per page, one PR per step (2 to 5) so each stays reviewable.
- Conventional Commits, squash merge. There is no CI (ADR-0015): lint, typecheck and tests run locally.
- Done = the page's five steps are complete and `docs/plan.md` is updated.
