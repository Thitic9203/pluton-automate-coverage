# Plan: six-numbers

- `public/ma-progress-core.mjs`: `automationStatusAutomated` list-aware; `buildOverview` e2e block gains `six`;
  `buildPyriteOverview` uses field 97 (drops the `automatedIds` argument).
- `public/index.html`: `sixCard()` above `.ols-cards` (grid, tokens, one column ≤640 px, bars grow from the left via the
  existing `animateOls`, numbers count up); `e2eValid` checks `six`; cache keys renamed; `pyriteAutomatedIds()` removed.
- Tests: `scripts/ma-progress-core.test.mjs`, `scripts/ma-instant-paint.test.mjs`; visual baselines for the OLS and Pyrite tabs.
- Kept: `functions/api/pyrite-automated.js` stays deployed (not read by the tab); its removal is a later change.
- Free only; no new dependency. Risk: the Pyrite status block now follows field 97 (equal to the test-title list today, T2).
