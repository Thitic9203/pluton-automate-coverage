# Plan — qase-latest-run-link

Spec `spec.md` (K1-K6) from `pluton-ai-agent` `docs/sdd/qase-latest-run/spec.md` L7.

## Files

- `public/ma-progress-core.mjs`: new exports `LATEST_RUN_TITLE`, `pickLatestRun(entities)` (pure, K3) and
  `latestRunUrl(project, id)`. Additive only.
- `public/index.html`: `latest: true` on the OLS and Pyrite `LIVE_TABS` entries; per-render lookup (K2) through
  `core.retryable`; reserved header slot `.latest-run-slot` (min-height 44 px, own row) and notes row `Latest run`; in-place
  fill with `innerHTML` of the slot (no append, K5).
- `scripts/latest-run.test.mjs` (new): pick-function unit tests.
- `tests/visual/tabs.visual.spec.cjs`: Qase route answers `search=` with `latestRuns` fixtures (OLS: two exact + one near
  title; Pyrite: one near title only); link and empty-state assertions; re-render test; new OLS/Pyrite baselines.

## Options weighed

- Link in the header vs only in the notes row: header (plan.md of L7 "header area"); notes row carries the empty state.
- Fill when the lookup returns vs wait for it: the live paint waits (cheap, one edge-cached GET); the cached paint fills in
  place, the slot is reserved so nothing moves.

## What can break

- Qase `search` semantics change: exact match is client-side, so a wider answer cannot link the wrong run.
- No cost, no new dependency, no write path (proxy stays GET only).
