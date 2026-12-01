# Plan — qase-latest-run-link

Spec `spec.md` (K1-K6) from `pluton-ai-agent` `docs/sdd/qase-latest-run/spec.md` L7.

## Files

- `public/ma-progress-core.mjs`: new exports `LATEST_RUN_TITLE`, `pickLatestRun(entities)` (pure, K3: completed first),
  `findLatestRun({ fetchJson, project })` (K2 paging + K4 shape checks) and `latestRunUrl(project, id)`. Additive only.
- `public/index.html`: `latest: true` on the OLS and Pyrite `LIVE_TABS` entries; per-render lookup (K2) through
  `core.retryable`; reserved header slot `.latest-run-slot` (min-height 44 px, own row) and notes row `Latest run`; in-place
  fill with `innerHTML` of the slot (no append, K5).
- `scripts/latest-run.test.mjs` (new): pick-function unit tests.
- `tests/visual/tabs.visual.spec.cjs`: Qase route answers `search=` with `latestRuns` fixtures (OLS: two exact + one near
  title; Pyrite: one near title only); link and empty-state assertions; re-render test; new OLS/Pyrite baselines.

- `public/ma-progress-core.mjs` (K7): Pyrite `runFilter` = exact `LATEST_RUN_TITLE`; tests in `scripts/ma-progress-core.test.mjs`
  move from the old prefix to the L1 title (owner-approved rule change L12) and assert an old `Pyrite Automate ·` run is ignored.
- `tests/visual/vendor/chart.js-4.4.1-auto.esm.js` + route in `tests/visual/tabs.visual.spec.cjs` (K8); visual Pyrite fixture
  run titled with the L1 title, Pyrite baselines regenerated for that text only.

## Options weighed

- Link in the header vs only in the notes row: header (plan.md of L7 "header area"); notes row carries the empty state.
- Fill when the lookup returns vs wait for it: fill in place (review M2), never wait; the slot is reserved so nothing moves.

- K7 exact title vs keep both old prefix and L1 title during the move: exact title only (L12 "instead"); the L8 seed run
  carries the newest result per case from the old runs, so nothing is lost once T7 runs. Before T7 the Pyrite tab shows
  every automated case as not run (no Latest run yet) — expected, T7 creates it.

## What can break

- Qase `search` semantics change: exact match is client-side, so a wider answer cannot link the wrong run.
- No cost, no new dependency, no write path (proxy stays GET only).
