# Plan: automate-yes-only
- `public/ma-progress-core.mjs`: `buildOverview` takes `exclude` (a Set of Qase case ids); `own` = cases not in it. `buildPyriteOverview`
  passes `exclude` from `manualIds` (its argument). Result carries `manualExcluded` (number or null) (R1, R3).
- `public/manual-cases-core.mjs`: `pyriteManualIds(data)` = Set of the numbers of `PYRITE-<id>` rows (R1, R4).
- `public/index.html`: before `core[tab.build]`, a tab with `manual: 'PYR'` reads `/api/manual-cases` and passes `manualIds`; a failed read
  passes none (R3).
- Tests: `scripts/ma-progress-core.test.mjs`, `scripts/manual-cases.test.mjs`. Free only: no new service.

## R4 OLS (16 Dec 2026)
- `public/ma-progress-core.mjs`: `automationStatusManual(c)` (field 97 has `1`); `buildOverview` takes `excludeIf` (a case predicate) next
  to `exclude`; `buildOlsOverview` passes it and returns `manualExcluded`. No list read for OLS (its rows have no Qase id), no new service.
- Test change: `live-qase-tabs R3a` expected a Manual case as to be automated; R4 replaces that, so the case now leaves the counts.
- Effect live (Qase 16 Dec 12:5x): OLS 911 = 828 Automated + 83 Manual, so the OLS tab shows total 828 and To be automated 0.
