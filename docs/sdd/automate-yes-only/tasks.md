# Tasks: automate-yes-only

| T | What | Rules | Test first | Done |
|---|---|---|---|---|
| T1 | core `exclude` + `pyriteManualIds` + index.html wiring + fallback copy | R1-R4 | listed case out of every count; no list = unchanged | ✅ unit 126 pass |
| T2 | Shared Manual rule (field 97 Manual + `Manual (…):` reason line; Pyrite list too) on MA, OLS, Pyrite; `manualCases` rows with suite module | R4, R6 | bare Manual stays To be automated; reason-line Manual and listed Pyrite leave every count; R3 unchanged | unit 131 pass; live OLS To be = cases with no script |
| T3 | One Manual table on every tab: Thai headers, Qase links, pinned header, 25 a page, 25/50/75/100 toggle buttons, prev / next | R5, R6 | renderer test: links, headers, 25 rows, page 3 of 60 = 10 rows, no `<select>` | live table on 3 tabs, 3 viewports |
| T4 | Manual table R5b: English title/columns, reason-grouped order, rows-per-page dropdown (button + listbox, opens upward), Page n of m | R5b | renderer test: English headers, dropdown markup, no select, reason order [3,5,1,9] | unit 132 pass; live 3 viewports |
| T5 | Manual table count at the right of the title row as "<n> Cases" | R5d | renderer test: `<b class="mc-count">18 Cases</b>`, "1 Case", "0 Cases" | ✅ unit |
