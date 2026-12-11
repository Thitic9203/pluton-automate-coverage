# Tasks: card-fetch-timeout

| Task | What | Rule | Failing test first | Done when | Status |
|---|---|---|---|---|---|
| T1 | Card fetch timeout + test | R1 | card-fetch-timeout R1 in `scripts/ma-instant-paint.test.mjs` (failed first: outcome 'hung') | `node --test scripts/*.test.mjs` 120/120 | ✅ 11 Dec 2026 in this PR |
| T2 | Deploy and one live read with no "updating" | R1 | - | deploy run green; live read in the owner's Chrome finishes | ⬜ |
