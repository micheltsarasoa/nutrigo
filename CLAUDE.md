# CLAUDE.md

NutriGo is a personal, single-user PWA: weekly meals, recipes, ingredients, nutrition, groceries. The goal now is six pages that look and behave like the prototype in `design/proposals/`.

**Read first:** [`docs/plan.md`](docs/plan.md) (what is next) and [`docs/how-we-work.md`](docs/how-we-work.md) (how). For a page, use `/build-page`.

## Stack

React + TypeScript + Vite (`apps/web`) · Hono + SQLite + Drizzle on Node 24, no build step (`apps/api`) · Zod schemas and pure functions (`packages/shared`) · Vitest, Playwright, axe. Details: [`docs/architecture/overview.md`](docs/architecture/overview.md).

## Commands

| Task | Command |
|---|---|
| Compare with the prototype | `npm run compare -- today` lists the measured differences and writes `compare/today-1440.png` |
| App with demo data | `npm run demo` |
| Install / dev | `npm ci` / `npm run dev` |
| Gates | `npm run lint`, `npm run typecheck`, `npm test` |
| Every check, in 10 lines | `npm run checks -- ingredients` (add `--fast` to stop after the unit tests). Logs in `checks/` |
| One test file | `npx vitest run <file>` |
| E2E | `npm run build`, then `npm run test:e2e` |
| Migration | `npm run db:generate`, then `npm run db:migrate` (also runs at boot), then `npm run docs:data-model` |
| Backup, restore drill | `npm run db:backup`, [release.md](docs/process/release.md) |
| Local production | `docker compose up --build`, http://localhost:3000 |
| On the phone | [phone-access.md](docs/guides/phone-access.md) |

## Rules

1. **The prototype wins.** Never restyle it. Report any difference.
2. **One page at a time**, one step at a time. Stop for the owner after scope and after look.
3. **No component before a second page needs it.** Reuse what exists.
4. **Least code that works.** A new dependency needs an ADR. Decisions change through a new ADR.
5. **Test first** for logic, API and bugs. Never skip, disable or `.only` a test.
6. Colours and fonts come from variables: `apps/web/src/prototype.css` for the shell and ported pages, `docs/design-system/tokens.json` for older components. kcal green, carbs yellow, protein orange, fat grey.
7. Weeks start on Monday. Money is EUR in integer cents. Units are written `g`.
8. No auth code (ADR-0002). No logging library. Secrets stay in env, never in the repo, the DB or settings.
9. Never delete a playground element unless the owner asks. `design/` is read-only.
10. Conventional Commits, short: body of 0 to 3 lines. PRs use the template and nothing more. **No AI attribution** in commits, PRs, issues or comments.
11. Run the gates before saying a task is done. Report failures with the error lines only.

## Save tokens

- One step of a page per session: start with `/clear`, not `/compact`. The page's file in `docs/pages/` says what comes next.
- Before you stop, write what the next step needs in that file, under "Next step".
- Run `npm run checks` instead of the separate commands: it prints the errors only.
- Locate code with `docs/code-map.md` (generated, never edit).
- Grep, never read whole: `design/**/*.html`, `docs/design-system/*.html`. Never read `support.js` or `image-slot.js`.
- Work inline. Subagents only for a wide search or when the owner asks.
- Don't subscribe to PR events or poll unless asked.

## Replies

In French, with the `i-have-adhd` skill. Code, docs and commits stay in English; code follows `ponytail`. Send a push notification when the owner must decide.

Lead with what the owner must do or decide. Plain words, no preamble, no recap.

- **Plan**: at most 10 steps, files, risks, questions.
- **End of task**: done (1 to 3 lines) · lint / typecheck / tests ✅/❌ · PR link · next action.
