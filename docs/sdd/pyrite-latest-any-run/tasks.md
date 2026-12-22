# Tasks: pyrite-latest-any-run

| # | Task | Rules | Failing test first | Done when | Status |
|---|------|-------|--------------------|-----------|--------|
| T1 | Measure on live Qase: automated cases whose newest result is from a non-ticket / non-W4 / non-Latest run; statuses of the winning results | P8 | none (measurement) | numbers written in the PR body | Done: newest results from Latest run 792, ticket runs 12, W4 runs 15, agent test runs 0 (22 Dec 08:22) |
| T2 | `resultSource` option + `any-run` newest-result-per-case in `buildOverview` | P1 P2 | newer failed in open run beats older passed; listed-without-result keeps older result | `node --test scripts/*.test.mjs` green | Done #83 |
| T3 | `buildPyriteOverview` uses `any-run`; OLS and MA unchanged | P1 P6 | OLS build gives the same numbers as before on the fixture | tests green | Done #83 |
| T4 | Latest-line text names run id, title, time | P3 | line text test | tests green | Done: line #83, its text test and the PASSED caption in the follow-up PR |
| T5 | Rejected result page rejects the build; page concurrency capped | P4 P5 | page-failure test, concurrency test | tests green | Done #83 (page failure); the 8-in-flight cap is the shared limiter, covered by the tab-load-5s R4 test |
| T6 | PR, merge on green, auto-deploy (`deploy.yml`) | all | CI `unit` job | Pages production shows the new code | Done: #83 merged 3e46a49, deploy.yml success |
| T7 | Live read after clearing both localStorage keys, wait for no "Updating from Qase", seconds measured; per-case count from Qase API | P1 P5 | none | numbers equal, report with time | Done 22 Dec 08:20: PASSED 806, NOT PASSED 27 (failed 5, skipped 7, blocked 1, not run 14) = independent Qase count. Cold load 16.0 s, 20 case + 29 result pages, no HTTP 429 (13.8 s on 28 Nov, tab-load-5s T4); the 5 s target was not met before and is not met now, the lever is tab-load-5s R7 (owner) |
| T8 | Board `runStatusCounts` any-run + parity test; build; `parity.json` passes | P7 | `gen-parity.test.mjs` case | parity passes or board build named pending | Board code changed, parity on a live snapshot equal (22 Dec 08:19); board build and publish follow |
