# Plan: ma-every-suite

## Files

- `public/ma-progress-core.mjs`: `buildMaOverview` passes `systems: null` (the OLS/Pyrite path: every case of the project).
- `public/index.html`: MA `counted` and `source` text (E4).
- `scripts/ma-progress-core.test.mjs`: the M1/M2 test now expects the suite "Other" case counted (E1, E2).
- `scripts/ma-instant-paint.test.mjs`, `tests/visual/tabs.visual.spec.cjs`: new note text.

## Choices weighed

- Add the two Revamp suites to `SYSTEMS`: rejected, a later root suite would drift again (E2) and `buildMaProgress` would change (E5).
- `systems: null`: one-line change on a path OLS and Pyrite already use and test. Chosen.

## Risks

- Tab load reads one request fewer (no `/suite/MA`). No new dependency, no cost.
- The browser cache key stays; a cached 255 paints first and is replaced by the live count (live-qase-tabs R8).
