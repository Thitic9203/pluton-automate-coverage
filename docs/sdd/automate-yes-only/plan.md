# Plan: automate-yes-only
- `public/ma-progress-core.mjs`: `buildOverview` takes `exclude` (a Set of Qase case ids); `own` = cases not in it. `buildPyriteOverview`
  passes `exclude` from `manualIds` (its argument). Result carries `manualExcluded` (number or null) (R1, R3).
- `public/manual-cases-core.mjs`: `pyriteManualIds(data)` = Set of the numbers of `PYRITE-<id>` rows (R1, R4).
- `public/index.html`: before `core[tab.build]`, a tab with `manual: 'PYR'` reads `/api/manual-cases` and passes `manualIds`; a failed read
  passes none (R3).
- Tests: `scripts/ma-progress-core.test.mjs`, `scripts/manual-cases.test.mjs`. Free only: no new service.
