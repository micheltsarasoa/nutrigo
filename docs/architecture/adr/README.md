# Architecture Decision Records

These use the Michael Nygard format. An ADR is **immutable once Accepted**: to change a decision, write a new ADR that supersedes it.

| # | Title | Status |
|---|---|---|
| [0000](0000-template.md) | Template | n/a |
| [0001](0001-sqlite.md) | SQLite as the only database | Accepted |
| [0002](0002-no-auth-edge-protection.md) | No in-app auth; protect at the edge | Accepted (edge mechanism: see [0009](0009-tailscale-and-cloudflare-access.md)) |
| [0003](0003-ponytail-minimal-code.md) | Ponytail: minimal code, rigorous process | Accepted |
| [0004](0004-railway-deployment.md) | Local Docker until v1.0.0, then Railway with a volume | Accepted (phone access: see [0009](0009-tailscale-and-cloudflare-access.md)) |
| [0005](0005-monorepo-single-image.md) | npm-workspaces monorepo, single Docker image | Accepted |
| [0006](0006-in-app-playground.md) | In-app `/playground` route instead of Storybook | Accepted |
| [0007](0007-release-please-semver.md) | SemVer + Conventional Commits + release-please | Accepted |
| [0008](0008-contrast-deviation.md) | Keep the design's colour contrast for now (temporary WCAG exception) | Accepted (temporary) |
| [0009](0009-tailscale-and-cloudflare-access.md) | Tailscale for phone access before v1.1, Cloudflare Access on Railway | Accepted |
| [0010](0010-ai-provider-choice-and-spend-cap.md) | AI provider chosen in settings (Claude, Mistral, DeepSeek) with a monthly spend cap | Accepted |
| [0011](0011-nutrition-sources-off-ciqual.md) | Nutrition sources: manual, Open Food Facts, CIQUAL (USDA dropped) | Accepted |
| [0012](0012-native-routing-and-vite-plugin-pwa.md) | Native routing (no React Router) and `vite-plugin-pwa` for the service worker | Accepted |
| [0013](0013-desktop-first-mvp.md) | Desktop-first until v1.0.0; mobile works but isn't designed | Accepted |
| [0014](0014-mvp-scope-s1-s4.md) | v1.0.0 after S4; Railway in S5, imports and AI in S6 | Accepted, amended by 0021 |
| [0015](0015-no-github-actions-sketch-validation.md) | No GitHub Actions; design validated on sketches | Accepted |
| [0016](0016-grocery-list-mobile-in-s4.md) | Phone grocery list in v1.0.0 | Accepted |
| [0017](0017-delete-planned-recipe.md) | Deleting a planned recipe takes it off the plan; eaten meals keep it archived | Accepted, amended by 0019 |
| [0018](0018-page-by-page.md) | Build page by page from the Proposals prototype | Accepted |
| [0019](0019-hide-deleted-recipes.md) | The app hides a deleted recipe, so Undo can bring it back | Accepted |
| [0020](0020-hide-deleted-ingredients.md) | The app hides a deleted ingredient, so Undo can bring it back | Accepted |
| [0021](0021-fridge-stock.md) | A Fridge page and a stock, before v1.0.0 | Accepted |

```mermaid
stateDiagram-v2
    [*] --> Proposed
    Proposed --> Accepted
    Proposed --> Rejected
    Accepted --> Superseded: new ADR replaces it
    Accepted --> Deprecated
```
