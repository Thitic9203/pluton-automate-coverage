# Plan: automate-all-wording

## Files

| File | Change | Rules |
|------|--------|-------|
| `public/ma-progress-core.mjs` | `LATEST_RUN_TITLE = 'Latest Automation Testing'`, `LEGACY_RUN_TITLES = ['Latest E2E Automation Testing']`; `pickLatestRun` and the Pyrite `runFilter` accept both; `findLatestRun` searches `Latest` + exact-title check (substring search already covers both titles) | W4, W9 |
| `public/index.html` | link text, overview title, isE2E card heading + first bullet, ticket card heading + sub line, remove unclassified ticket note; MICA unchanged in layout (no ticket card) | W1-W3, W5, W6, W8 |
| `lib/e2e-tickets-core.mjs` | new `automateTicketFigure` (any linked case counts); `e2eTicketFigure` kept exported until no caller, then removed in the same PR after grep | W6 |
| `functions/api/ols-tickets.js`, `functions/api/pyrite-tickets.js` | call the new figure; Pyrite uses field 97 (`automationStatusAutomated`) instead of the pyrite-qa-e2e tarball read | W6, W7 |
| `scripts/*.test.mjs`, `tests/visual/*` | failing tests first; visual snapshots regenerated for the new text only | Done when |

Cross-repo (own PR each, after this one is green):

| Repo | Change | Rule |
|------|--------|------|
| `ols-qa-automate` | `LATEST_TITLE` in `scripts/lib/qase-round.ts` + `ci-assert-qase-report.ts`; cleanup also deletes runs titled with the legacy title | W4 |
| `pyrite-qa-automate` | same constant in its `report:qase` | W4 |
| `pluton-ai-agent` | docs `qase-latest-run` L1 title, `clients-b.mjs` comment + test fixture strings, board text | W1, W4 |

## Library / cost

No new dependency, no new secret, no paid call. New cost: NO. Other repos touched: YES (listed above, owner repos only).

## Options weighed

- Rename the Qase run vs keep the title and only relabel the link: the run line and Qase itself would still say E2E (W1),
  so rename. The legacy title is still read so the link never breaks between deploy and the next real round.
- Ticket figure on field 97 for Pyrite vs the test-title tarball: field 97 is the tab's own reader since
  script-prep-flow R17; one reader for card and tab avoids two numbers. The tarball read and `GITHUB_TOKEN` use are dropped.

## What can break

- Pyrite pass results: `runFilter` reads only the Latest run; if it matched neither title, Passed drops to 0. Covered by a
  test for both titles.
- Filter 24026 key set grows (No-case tickets now count); the sync rewrites its JQL once — expected.
- Cached payloads under the old keys still paint old wording until refetch; the wording lives in markup, not the cache, so
  no key bump needed.
