# Tasks: automate-yes-only

| T | What | Rules | Test first | Done |
|---|---|---|---|---|
| T1 | core `exclude` + `pyriteManualIds` + index.html wiring + fallback copy | R1-R4 | listed case out of every count; no list = unchanged | ✅ unit 126 pass |
| T2 | OLS tab: field 97 Manual cases leave every count (`automationStatusManual`, `excludeIf`), `manualExcluded` = their number | R4, R5 | an OLS Manual case is out of total, waiting and the six numbers; R3a test updated (Manual no longer to be automated) | unit 127 pass; live OLS total = Qase count minus Manual |
