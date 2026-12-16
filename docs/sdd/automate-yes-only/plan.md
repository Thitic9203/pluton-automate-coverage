# Plan: automate-yes-only
- `public/ma-progress-core.mjs`: `buildOverview` takes `exclude` (a Set of Qase case ids); `own` = cases not in it. `buildPyriteOverview`
  passes `exclude` from `manualIds` (its argument). Result carries `manualExcluded` (number or null) (R1, R3).
- `public/manual-cases-core.mjs`: `pyriteManualIds(data)` = Set of the numbers of `PYRITE-<id>` rows (R1, R4).
- `public/index.html`: before `core[tab.build]`, a tab with `manual: 'PYR'` reads `/api/manual-cases` and passes `manualIds`; a failed read
  passes none (R3).
- Tests: `scripts/ma-progress-core.test.mjs`, `scripts/manual-cases.test.mjs`. Free only: no new service.

## R4-R6: one Manual rule and table on MA, OLS, Pyrite (16 Dec 2026)
- `public/ma-progress-core.mjs`: `automationStatusManual`, `manualReasonOf`, `buildManualAware` (shared by `buildMaOverview`,
  `buildOlsOverview`, `buildPyriteOverview`); `buildOverview` takes `excludeIf`; result `manualExcluded`, `manualCases`
  `[{ id, code, title, module, reason }]`; module = suite title from `/suite/<project>` (read only when there are Manual rows; a failed
  read shows `—`). `pyriteManualReasons` = list Map id -> reason.
- `public/manual-cases-core.mjs`: `manualSection(rows, { page, size })`; `public/index.html`: slot on every tab, filled from the payload,
  sticky header CSS, toggle buttons (no native select).
- Why the reason line: ols-qa-e2e `automation-sync.ts:25` writes field 97 Manual for every unscripted case, so field 97 alone would hide
  unscripted cases (16 Dec: 83 OLS Manual, 13 with a reason line, 70 without). Those 70 stay To be automated.
- Test change: `live-qase-tabs R3a` gains a no-field-97 case; a bare Manual case is still To be automated.
