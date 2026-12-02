# Release and deployment

## Local v1.0 release candidate

ADR-0015 pauses GitHub Actions for the local MVP. Use `1.0.0-rc.1` for acceptance and run lint, type checking, the test suite, the production build and Playwright locally. Run the restore drill in step 4 below against a copy of the database.

Use the candidate for a full week on the laptop and phone via [Tailscale](../guides/phone-access.md). Exercise planning, the diary and shopping, including closing and reopening the grocery list offline and syncing it after reconnecting. Record any problems in the integration PR and repeat the affected checks after a fix.

After acceptance, update the version and changelog to `1.0.0`, merge the reviewed integration PR and create the `v1.0.0` tag manually from the accepted commit. The Railway deployment belongs to v1.1.

## 1. Versioning

- **SemVer** `MAJOR.MINOR.PATCH`. The whole monorepo shares one version (ADR-0005, ADR-0007).
- `0.x` until v1.0.0. **Each sprint = one minor** (`0.2.0`, `0.3.0`, …), and **hotfix = patch**.
- The first release is `0.1.0`, set by `initial-version` in `release-please-config.json`. Without it, release-please starts at `1.0.0`.
- The release-please PR stays open during the sprint and updates itself. Only `/cut-release` merges it, at the end of the sprint.
- The version comes from Conventional Commits:

| Commit type | Bump (pre-1.0) | In changelog |
|---|---|---|
| `feat:` | minor | Features |
| `fix:` / `perf:` | patch | Bug fixes / Performance |
| `feat!:` / `BREAKING CHANGE:` | minor (pre-1.0), major after | Breaking |
| `docs:` `test:` `refactor:` `chore:` `ci:` | none | hidden |

## 2. Pipeline

```mermaid
flowchart LR
    pr[PR] --> ci{ci.yml<br/>lint · types · unit · integration · e2e · a11y · build}
    ci -- green --> merge[Squash merge to main]
    merge --> rp[release.yml: release-please<br/>updates the release PR]
    rp -- owner merges at sprint end --> tag[Tag vX.Y.Z + GitHub Release<br/>+ CHANGELOG.md]
    tag --> img[Build & push image<br/>ghcr.io/micheltsarasoa/nutrigo:X.Y.Z]
    img --> dep{RAILWAY_ENABLED?}
    dep -- true --> rw[deploy.yml → Railway]
    dep -- false, until v1.1 --> local[Pull the image locally]
    rw --> smoke[Smoke check /health]
```

## 3. Sprint release checklist (`/cut-release`)

1. Every issue in the sprint milestone is Done or moved to the next milestone.
2. CI is green on `main`.
3. Review the release-please PR: is the changelog readable, and is the version the expected minor? It has no CI yet, because GitHub doesn't run workflows on PRs opened by `GITHUB_TOKEN`: close and reopen it as the owner, then wait for the 5 checks to pass. `main`'s protection blocks the merge until they do, admins included.
4. From Sprint 1: run the **restore drill**, without Docker. Restore the latest backup to a scratch file, never over `data/nutrigo.db` (its `-wal` file would be replayed onto the restored copy), then run the smoke e2e against it:

   ```powershell
   npm run db:backup   # skip if today's backup exists
   npm run build
   New-Item -ItemType Directory -Force apps/web/.e2e-data
   Remove-Item apps/web/.e2e-data/restore.db* -ErrorAction Ignore   # a stale -wal would replay onto the new copy
   Copy-Item (Get-ChildItem data/backups/*.db | Sort-Object Name | Select-Object -Last 1) apps/web/.e2e-data/restore.db
   $env:E2E_DATABASE_PATH = ".e2e-data/restore.db"   # relative to apps/web
   npm run test:e2e:smoke
   ```

   In bash, write `E2E_DATABASE_PATH=.e2e-data/restore.db npm run test:e2e:smoke`. With that variable set the run never reuses a server, so if port 4175 is busy it stops instead of testing another DB. Report pass or fail.
5. Merge the release PR. This creates the tag, the GitHub Release and the image, and deploys.
6. Check `/health` on the deployment, then close the milestone.

## 4. Hotfix

Branch `fix/…` from `main`, then PR and merge. release-please proposes `X.Y.(Z+1)`. Merge that release PR right away.

## 5. Rollback

- **Code**: re-run `deploy.yml` (workflow_dispatch) with the previous tag. Images are immutable per version.
- **Data**: migrations only go forward. If a release corrupts data, restore the pre-deploy backup and deploy the previous tag.

## 6. Environments

| Env | URL | Data | Playground |
|---|---|---|---|
| Dev | `localhost:5173` | `./data/dev.db` | on |
| Local prod-like | `localhost:3000` via compose | `./data/nutrigo.db` | off |
| Production (v1.1.0+, Sprint 6) | Railway domain behind edge protection | Railway volume `/data` | off |
