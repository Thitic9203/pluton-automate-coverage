# Tasks — E2E-only OLS and Pyrite tabs

| Id | Task | Rules | Test that fails first | Done when |
|---|---|---|---|---|
| T1 | Core: field 57 filter, `e2e` counts, unknown value fails; MA untouched | R1, R2, R3, R6, R7 | unit: No/unclassified leave every bucket; counts; unknown value throws; MA ignores field 57; Pyrite ids path filtered | `node --test scripts/*.test.mjs` green |
| T2 | Page: unclassified + No figure, notes "Cases counted", Thai criterion card, new cache keys | R3, R4, R5, R8, R9 | visual: criterion text + notes line on OLS/Pyrite, absent on MA | visual + axe green (36 shots + theme test), new OLS/Pyrite baselines, MA baselines unchanged |
| T3 | PR with OCR delegation coverage, "New cost: NO", "Touches other repos: NO" | R10 | — | PR open to main |
| T4 | Ticket figure core: E2E tickets, automated E2E, unclassified, NCBS alias | R11–R13, R17 | unit: all-No ticket out; unclassified counted apart; NCBS-n = PYR-n; unknown value fails | unit green |
| T5 | `/api/pyrite-tickets` reads Qase; new `/api/ols-tickets`; OLS card reads it | R14–R18 | unit: functions with mocked fetch (Qase page fail = 502) | unit green |
| T6 | Card lines (note, unclassified, Jira scope) both tabs | R13, R14 | page + visual: note and unclassified line | unit + visual/axe green |
| T7 | Test for padded IsE2E value (OCR Low on #49) | R1 | unit: `" 1 "` reads Yes | unit green |
