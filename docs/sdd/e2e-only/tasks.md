# Tasks — E2E-only OLS and Pyrite tabs

| Id | Task | Rules | Test that fails first | Done when |
|---|---|---|---|---|
| T1 | Core: field 57 filter, `e2e` counts, unknown value fails; MA untouched | R1, R2, R3, R6, R7 | unit: No/unclassified leave every bucket; counts; unknown value throws; MA ignores field 57; Pyrite ids path filtered | `node --test scripts/*.test.mjs` green |
| T2 | Page: unclassified + No figure, notes "Cases counted", Thai criterion card, new cache keys | R3, R4, R5, R8, R9 | visual: criterion text + notes line on OLS/Pyrite, absent on MA | visual + axe green (36 shots + theme test), new OLS/Pyrite baselines, MA baselines unchanged |
| T3 | PR with OCR delegation coverage, "New cost: NO", "Touches other repos: NO" | R10 | — | PR open to main |
| T4 | Ticket figure (Q1–Q3) | parent edge case | — | blocked on owner answers to Q1–Q3 |
