# NutriGo

A personal PWA to plan weekly meals, manage recipes, track nutrition and shop offline.

> Status: **v1.0 release candidate**. The six proposed screens share one workspace. The grocery list is usable on a phone. See the [roadmap](docs/roadmap.md).

## Run locally

```bash
npm ci
npm run dev
```

For a production-like build, use `docker compose up --build` and open `http://localhost:3000`.
The [phone access guide](docs/guides/phone-access.md) covers Tailscale and PWA installation.

## Portable SQLite data

NutriGo stores ingredients, recipes, meals, shopping lists and targets in
`data/nutrigo.db` by default. Set `DATABASE_PATH` to an absolute path to use a
different file. The API applies migrations when it starts.

Run `npm run db:backup` to produce a standalone SQLite copy in the `backups/`
folder next to the active database. To restore it, copy the backup to a local
path and start NutriGo with `DATABASE_PATH` set to that path. Git and Docker
ignore local SQLite databases and their sidecar files. Get the database
owner's approval before publishing or sharing a copy.

## Documentation

| Doc | What's in it |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Rules for agents working on this repo |
| [PRD](docs/prd/PRD.md) | Vision, goals, scope, requirements |
| [Roadmap](docs/roadmap.md) | Sprints and releases |
| [Specs](docs/specs/) | One spec per feature |
| [Architecture](docs/architecture/overview.md) | System, frontend, backend, data model, ADRs |
| [Coding policy](docs/process/coding-policy.md) | Atomic design, test-first, playground validation |
| [Workflow](docs/process/workflow.md) | Sprints, board, Definition of Ready and Definition of Done |
| [Release](docs/process/release.md) | Versioning, changelog, deployment |
| [Testing](docs/testing/strategy.md) | Test pyramid, tools, CI gates |
| [Phone access](docs/guides/phone-access.md) | Open and install the local app on the phone over Tailscale |
| [Design system](docs/design-system/) | Tokens, components, data-visualisation rules |

## First-time setup

```bash
# GitHub board, labels and milestones (needs gh CLI with the 'project' scope)
gh auth refresh -s project
./scripts/setup-github.sh
```
