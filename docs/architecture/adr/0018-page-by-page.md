# ADR-0018: Build page by page from the Proposals prototype

- Status: Accepted (2026-12-22)
- Date: 2026-12-22
- Deciders: Owner
- Amends: ADR-0006 (playground for every component), ADR-0013 (the prototype sets the layouts), ADR-0015 (sketch per component)

## Context
Components were built bottom-up from an earlier design, then assembled into pages. The pages work, but they don't look like the prototype: each component was right alone, and nobody compared a whole page until the end.

In the prototype's CSS, 2,136 of 3,211 distinct rules appear on one page only. Most of the look belongs to pages, not to shared components.

## Decision
1. `design/proposals/` is the visual reference. It replaces `design/source/`.
2. Work goes one page at a time: scope, port the look, connect the data, interactions, lock (`docs/how-we-work.md`).
3. A component is extracted when a second page needs it.
4. Page CSS may use the prototype's `px` values. Colours and fonts still come from tokens.
5. Logic, API and bug fixes stay test-first. The look is checked by side-by-side images, then screenshot baselines.
6. Sprints are replaced by the page list in `docs/plan.md`.

## Alternatives considered
| Option | Pros | Cons |
|---|---|---|
| Keep bottom-up | Clean component library | The page is only seen at the end; that is the current problem |
| Embed the prototype's HTML and JavaScript as is | Exact look at once | Hardcoded data and 74 to 185 KB of script per page to untangle |
| **Port page by page (chosen)** | Look checked in days, data and tests kept | Some duplicated CSS until a second page needs it |

## Consequences
- Existing components, API and tests stay. Those that don't match the prototype are changed when their page comes up.
- Specs keep their behaviour rules; where a spec's design reference differs from the prototype, the prototype wins.
