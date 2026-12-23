# Tasks: tab-load-incremental

Implementation starts after the owner approves this plan and answers O1.

| # | Task | Rules | Failing test first | Done when | Status |
|---|---|---|---|---|---|
| T1 | `result-store.mjs`: validate, signature, merge, count check | I2-I5, I7, I8 | new / edited / late / deleted result; broken store; storage throws | unit tests green | Open |
| T2 | Pyrite builder uses the store | I1, I2, I4-I6 | incremental equals full on every fixture; count differs gives a full read | unit tests green | Open |
| T3 | OLS builder uses the store | I3, I6 | unchanged run is not requested; changed run is | unit tests green | Open |
| T4 | Suites with the rest; in-flight cap per path | I10-I12 | request order and max in flight; no store gives the same requests as before | unit tests green | Open |
| T5 | Page: pass the store, `?fresh=1`, card not awaited | I5, I9, I14 | numbers paint while the card is still pending | unit, visual and axe green | Open |
| T6 | Parity build on this branch, merge, deploy, measure 3 cold rounds per tab, compare with `?fresh=1` | I6, Done when | none (measurement) | seconds and equality written here | Open |
| T7 | Look for the double load per click: count `showApp` calls in a long-open page | Not covered | a second auth event must not add a second tab listener, if that is the cause | cause with evidence, or "not reproduced" | Open |
| T8 | pluton-ai-agent: read-back uses `?fresh=1` | I13 | none (document) | PR merged | Open |
