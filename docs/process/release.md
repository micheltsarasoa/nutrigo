# Release, backup and restore

GitHub Actions and release-please are paused (ADR-0015), so releases are made by hand.

## Release

1. Every page in [plan.md](../plan.md) for this version is done.
2. Gates pass: lint, typecheck, tests, build, e2e.
3. The restore drill below passes.
4. Update the version in `package.json` and `CHANGELOG.md`, merge, tag `vX.Y.Z` on `main`.

v1.0.0 also needs one week of real use on the laptop and phone, including the grocery list offline.

Versions follow SemVer: `feat` = minor, `fix` = patch, breaking = major.

## Restore drill

Never restore over `data/nutrigo.db`: its `-wal` file would be replayed onto the copy.

```powershell
npm run db:backup
npm run build
New-Item -ItemType Directory -Force apps/web/.e2e-data
Remove-Item apps/web/.e2e-data/restore.db* -ErrorAction Ignore
Copy-Item (Get-ChildItem data/backups/*.db | Sort-Object Name | Select-Object -Last 1) apps/web/.e2e-data/restore.db
$env:E2E_DATABASE_PATH = ".e2e-data/restore.db"
npm run test:e2e:smoke
```

In bash: `E2E_DATABASE_PATH=.e2e-data/restore.db npm run test:e2e:smoke`.

## Rollback

Migrations only go forward. Restore the backup made before the release, then run the previous tag.
