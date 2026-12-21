# Plan: pyrite-latest-any-run

## Files touched

- `public/ma-progress-core.mjs`: `buildOverview` gets `resultSource: 'latest-run' | 'any-run'` (default `'latest-run'`, OLS and MA unchanged).
  `'any-run'` reads `fetchAll(fetchJson, '/result/Pyrite')` in parallel with cases and runs, keeps the newest result per case id (`end_time`, ties
  by list order), and skips the run walk and `runFilter`. `buildPyriteOverview` passes `'any-run'` (both the plain and the manual-aware path).
  `latestRun` in the answer becomes `{ id, title, completedAt, cases, passed, notPassed, ... }` of the newest counted result's run (P3).
- `public/index.html`: the "รอบทดสอบล่าสุด" line text for Pyrite (P3). The link and `findLatestRun` (K1-K5) are not touched.
- `scripts/ma-progress-core.test.mjs` (new cases) and `scripts/latest-run.test.mjs` (line text).
- Not in this repo: `~/wayfinder/pyrite-tc-auto/board/automate-e2e.mjs` `runStatusCounts` (P7), tests in `gen-parity.test.mjs`. The board dir is not a git
  repo; the change goes in after the dashboard deploy.

## Data

`GET /api/qase/result/Pyrite?limit=100&offset=N` (proxy already passes every Qase path). Entity fields used: `case_id`, `status`, `end_time`,
`run_id`. Run title and `end_time` of the winning run come from the run list already read (`/run/Pyrite`, open runs included: today the
call asks `status=complete`; the any-run path reads all runs).

## Alternatives weighed

- Per-run result fetch (today's walk, filter dropped): 100 runs = 100+ calls, Qase answers 429 after ~40 quick calls (measured 22 Dec). Rejected.
- Case `last result` field: Qase does not return one on `/case`. Rejected.
- Project-wide result list: 29 pages today, same order of cost as the 19 case pages. Chosen.

## What could break

- Result list grows with every round (about 1 page per 100 results): the P5 timing check will show it; a later cut is `from_end_time`.
- Agent flow-test runs can hold the newest result of an automated case (P8): measured before the PR, owner decides (O2).
- Board parity fails until P7 ships: deploy the dashboard and the board change inside one window, board build right after.
- A case whose newest result is `in_progress` or `untested` status counts NOT PASSED; checked on live data before the PR.
