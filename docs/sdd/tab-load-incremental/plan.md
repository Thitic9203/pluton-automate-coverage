# Plan: tab-load-incremental

## Files

| File | Change | Rules |
|---|---|---|
| `public/result-store.mjs` (new) | Pure functions: read / validate / merge / signature / count check; storage passed in | I2-I5, I7, I8 |
| `public/ma-progress-core.mjs` | `buildOverview` takes an optional `store` and in-flight cap; suites requested with the rest | I1-I6, I10-I12 |
| `public/index.html` | `renderLive` passes the store for OLS and Pyrite, reads `?fresh=1`, no longer awaits the ticket card | I5, I9, I14 |
| `scripts/result-store.test.mjs` (new), `scripts/ma-progress-core.test.mjs` | Tests first | all |
| pluton-ai-agent `docs/sdd/board-coverage-parity/spec.md` R6b.1, `live-read-back.md` | `?fresh=1` in place of removing keys (own PR) | I13 |

`coverage-parity.mjs` loads only `index.html` and `ma-progress-core.mjs`, and its sandbox refuses any other import. So `result-store.mjs` must be
imported by the page only on the store path and passed in as an object; `ma-progress-core.mjs` must not import it, and an import failure means Full read.

## Options weighed

| Option | Verdict |
|---|---|
| Read only changed results, store in the browser | Chosen: free, live, checkable against Qase's own total |
| More requests in flight with full reads | Rejected: 65 requests pass 50 per 10 s, a limit shared by the whole workspace |
| Compute in a Pages Function | Rejected: 65 upstream requests pass the free plan's limit of 50 subrequests |
| Scheduled static numbers | Rejected: tab-load-5s R6 (live, no data files) |

## What could break

- Wrong numbers from a stale store: I4, I5 and I6 guard it; `?fresh=1` is the manual check.
- Parity build: guarded by I12 and by running the build before merge.
- Ticket card now lands after the numbers: its slot must keep its height, no layout shift (visual suite, 3 viewports, 2 themes).
- Roll back: revert the PR; the leftover store key is unused.

New cost: NO. Other repositories: one documentation change in pluton-ai-agent (I13).
