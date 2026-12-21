# Pyrite tab counts each case's latest result from any run (pyrite-latest-any-run)

Owner 22 Dec 2026 (typed in the parent session, relayed by session "Pyrite: clear jobs left with only a dev test run"): "แก้ให้นับทุก run",
after being told that PASSED 607 / NOT PASSED 221 count only the run titled "Latest Automation Testing" finished 17 Dec 2026 and leave out
every later run (W4 post-merge runs 2072-2074 and 2083). It supersedes the owner's earlier "ไม่ต้อง คงตามสเปก" (same day, this session).

Replaces, for the Pyrite tab only: pyrite-automation-only R2-R4 and qase-latest-run-link K7 / pluton-ai-agent qase-latest-run L12
("the automated run is the one run titled exactly `Latest Automation Testing`"), and the "Completed run" / "Case result" definitions of
live-qase-tabs for Pyrite. Everything else stays: status-follows-automation S1-S3, automate-yes-only (manual list), e2e-only six numbers.

## Measured 22 Dec 2026 (Qase API read, project Pyrite)

- 1934 cases; field 97 Automated 829; 100 runs, 2813 results project-wide (`GET /result/Pyrite`, oldest first, 29 pages of 100).
- Today's tab (Latest run only): PASSED 801 / NOT PASSED 28 after the Chrome refresh of run 178. Before it: 607 / 221.
- Runs 2072-2074 (hand-entered W4 post-merge, 21 Dec) are separate runs; the tab ignores them.

## Definitions

- **Case result** (Pyrite): for a case in scope, its result with the latest `end_time` among all results of project Pyrite, whatever the
  run (any title, completed or open). Equal `end_time`: the later one in Qase's list order. Results of case ids not in scope are ignored.
- **Result status**: Qase result `status` as stored (`passed`, `failed`, `blocked`, `skipped`, `invalid`, ...).

## Rules

- **P1** — When the Pyrite tab opens, it must classify each automated case by its Case result: `passed` → PASSED; any other status →
  NOT PASSED (failed / blocked / skipped / invalid / other); no result at all → NOT PASSED · not run. A case that is not automated (field 97
  has no `2`) stays TO BE AUTOMATED whatever it holds (status-follows-automation S1). `passed + notPassed + waiting = total` must hold, else the
  tab shows its error and no numbers (live-qase-tabs R3).
- **P2** — The results must come from Qase's project-wide result list (`/result/Pyrite`, every page), not from a title filter and not from
  run membership. A run that lists a case but holds no result for it must not hide an older result of that case.
- **P3** — The line "รอบทดสอบล่าสุด" must name the newest result counted (run id, run title, its `end_time` in Bangkok time), so the reader sees
  which run the numbers last moved with. The link "Latest Automation Testing ↗" to the recreated run (qase-latest-run-link K1-K5) stays as is.
- **P4** — A failed page, a timeout or a body that is not a Qase list must reject the whole computation (ma-tabs R23); the tab keeps the
  last numbers and says "Update failed" (live-qase-tabs). Retry and hedge as today (R28, R29, R40).
- **P5** — Tab load must stay within the tab-load-5s budget: result pages are fetched with the same concurrency cap as the case pages
  (`MAX_IN_FLIGHT`), in parallel with the case and run lists. Measure on the live page and report the seconds.
- **P6** — The OLS and MA tabs keep their current rule (Latest run only) unless the owner extends this to them (open question O1);
  `buildOverview` takes the result source as an option so a later switch is one argument.
- **P7** — Board parity (pluton-ai-agent board-coverage-parity R1-R4): the PwqZ board's Pyrite run numbers must follow the same rule,
  because the parity compare runs the dashboard's own deployed code against the board's `runStatusCounts` on one Qase snapshot. Board change
  (`~/wayfinder/pyrite-tc-auto/board/automate-e2e.mjs`) ships after the dashboard is deployed; until then the board's Pyrite PASSED / NOT PASSED
  will mismatch and `gen.mjs` will refuse to write `board.html`.
- **P8** — The PR must report, measured on the live Qase data, how many automated cases take their newest result from a run that is not a
  ticket, W4 or Latest run (for example `Sync test`, `[AI Agent test]`, `PYR-0`). No exclusion is added without the owner's word (open question O2).

## Open questions for the owner

- **O1** — OLS tab too (same rule), or Pyrite only? Default here: Pyrite only.
- **O2** — Count agent flow-test runs (`[AI Agent test]`, `PYR-0`, `Sync test`) like any run? Default here: yes, "ทุก run".

## Done when

- Unit tests (written first): P1 a newer failed result in an open run beats an older passed one; P1 a case listed in a newer run with no
  result keeps its older result (P2); P1 non-automated case with a passed result stays TO BE AUTOMATED; P3 note names run id, title, time;
  P4 a rejected result page rejects the build; the OLS build is unchanged (P6).
- Live, after deploy and after clearing `pluton-ols-overview-six` and `pluton-pyrite-overview-six`: Pyrite PASSED / NOT PASSED equal the
  independent per-case count from Qase (API read, newest `end_time` per case), with the measured time and seconds of the load.
- Board: the PwqZ Pyrite numbers equal the dashboard after the board change (parity.json passes), or the report names that the board
  build is still pending.
