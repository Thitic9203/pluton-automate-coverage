# Tasks: tab-load-incremental

Owner 23 Dec 2026: "อนุมัติ ใช้ 16 คำขอ" (plan approved, O1 = yes).

| # | Task | Rules | Failing test first | Done when | Status |
|---|---|---|---|---|---|
| T1 | `result-store.mjs`: validate, signature, merge, count check | I2-I5, I7, I8 | new / edited / late / deleted result; broken store; storage throws | unit tests green | Code done: `scripts/result-store.test.mjs` |
| T2 | Pyrite builder uses the store | I1, I2, I4-I6 | incremental equals full on every fixture; count differs gives a full read | unit tests green | Code done: unit tests, plus a random run of 9600 opens (OLS and Pyrite) against a simulated Qase, 0 differences from a Full read |
| T3 | OLS builder uses the store | I3, I6 | unchanged run is not requested; changed run is | unit tests green | Code done: same tests and random run |
| T4 | Suites with the rest; in-flight cap per path | I10-I12 | request order and max in flight; no store gives the same requests as before | unit tests green | Code done |
| T5 | Page: pass the store, `?fresh=1`, card not awaited | I5, I9, I14 | numbers paint while the card is still pending | unit, visual and axe green | Code done: `scripts/tab-load-page.test.mjs`; 18 of 18 full-page shots (3 tabs, 3 widths, 2 themes) equal to main. The 18 tab tests of `tests/visual` already fail on main: they expect Manual count "2", the page says "0 Cases" |
| T6 | Parity build on this branch, merge, deploy, measure 3 cold rounds per tab, compare with `?fresh=1` | I6, Done when | none (measurement) | seconds and equality written here | Open |
| T7 | Look for the double load per click: count `showApp` calls in a long-open page | Not covered | a second auth event must not add a second tab listener, if that is the cause | cause with evidence, or "not reproduced" | Guard added in `showApp`: a second sign-in event added every listener again, which gives two loads per click. That the double load of 23 Dec came from such an event was not observed |
| T8 | pluton-ai-agent: read-back uses `?fresh=1` | I13 | none (document) | PR merged | Open |
