# Plan — E2E-only OLS and Pyrite tabs

Spec: `docs/sdd/e2e-only/spec.md`.

## Files

| File | Change | Rules |
|---|---|---|
| `public/ma-progress-core.mjs` | `buildOverview` takes an optional `e2eOnly` flag: reads field 57 per case (same reader shape as field 97, live-qase-tabs R3a), keeps Yes cases as `own`, returns `e2e: { yes, no, unclassified, projectTotal }`; unknown value throws. `buildOlsOverview` / `buildPyriteOverview` pass it; `buildMaOverview` does not. | R1, R2, R3, R6, R7 |
| `scripts/ma-progress-core.test.mjs` | New tests first (fail), then pass. | R1–R3, R6, R7 |
| `public/index.html` | OLS / Pyrite cache keys renamed; `paintLive` shows the unclassified + No figure (only when `d.e2e`), the notes row "Cases counted" line and the Thai criterion card (only for OLS / Pyrite); `maValid` unchanged. Tokens only. | R3, R4, R5, R8, R9 |
| `tests/visual/tabs.visual.spec.cjs` | Fixtures give OLS / Pyrite cases field 57 values (Yes, No, none) so every new element renders; assert MA has no criterion block; new baselines for OLS + Pyrite. | R9, R7 |
| `docs/sdd/e2e-only/*` | Spec, plan, tasks. | — |

## Data shape

`d.e2e = { field: 57, yes, no, unclassified, projectTotal }` (present only on OLS / Pyrite). `d.cases.total = yes`.

## Options weighed

- Filter in the core (chosen) vs in the page: the core already owns every count and the sum check; one place, testable in node.
- Unclassified as a fifth bucket in the bar: rejected — the bar's buckets add to the counted total (R2), and an unclassified
  case is not part of the E2E total (parent E5).
- Ticket figure: not changed (spec "open question"), so no Pages Function or Jira filter change, no new subrequests.

## Cost

New cost: none (same Qase calls: field 57 arrives in the `/case` pages already fetched). No new dependency.

## What may break

- Old cached numbers painted as E2E → cache keys renamed (R8).
- OLS today has 0 Yes: tab reads 0 everywhere until classification lands — expected, stated by the unclassified figure.
- Visual baselines for OLS / Pyrite change on purpose; MA baselines must stay byte-identical.
