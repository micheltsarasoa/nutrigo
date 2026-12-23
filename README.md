# NutriGo

A personal PWA to plan weekly meals, manage recipes, track nutrition and shop offline.

> Status: **v1.0 release candidate**. The six proposed screens share one workspace. The grocery list is usable on a phone. See the [plan](docs/plan.md).

## Run locally

```bash
npm ci
npm run dev
```

Open http://localhost:5173. To try it with sample data instead of yours: `npm run demo`, then http://localhost:3000/plan/2026-W43.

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

Start with the [documentation index](docs/README.md). Agents start with [CLAUDE.md](CLAUDE.md).

## First-time setup

```bash
# GitHub board, labels and milestones (needs gh CLI with the 'project' scope)
gh auth refresh -s project
./scripts/setup-github.sh
```
