# Tasks: pyrite-latest-any-run

| # | Task | Rules | Failing test first | Done when |
|---|------|-------|--------------------|-----------|
| T1 | Measure on live Qase: automated cases whose newest result is from a non-ticket / non-W4 / non-Latest run; statuses of the winning results | P8 | none (measurement) | numbers written in the PR body |
| T2 | `resultSource` option + `any-run` newest-result-per-case in `buildOverview` | P1 P2 | newer failed in open run beats older passed; listed-without-result keeps older result | `node --test scripts/*.test.mjs` green |
| T3 | `buildPyriteOverview` uses `any-run`; OLS and MA unchanged | P1 P6 | OLS build gives the same numbers as before on the fixture | tests green |
| T4 | Latest-line text names run id, title, time | P3 | line text test | tests green |
| T5 | Rejected result page rejects the build; page concurrency capped | P4 P5 | page-failure test, concurrency test | tests green |
| T6 | PR, merge on green, auto-deploy (`deploy.yml`) | all | CI `unit` job | Pages production shows the new code |
| T7 | Live read after clearing both localStorage keys, wait for no "Updating from Qase", seconds measured; per-case count from Qase API | P1 P5 | none | numbers equal, report with time |
| T8 | Board `runStatusCounts` any-run + parity test; build; `parity.json` passes | P7 | `gen-parity.test.mjs` case | parity passes or board build named pending |
