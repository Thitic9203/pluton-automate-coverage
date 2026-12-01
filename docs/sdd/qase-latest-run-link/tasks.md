# Tasks — qase-latest-run-link

| # | Task | Rules | Test first | Done when | Status |
|---|------|-------|------------|-----------|--------|
| T1 | `pickLatestRun` + `latestRunUrl` in core | K3 | `scripts/latest-run.test.mjs` fails (no export) | unit green | ✅ |
| T2 | Page: lookup, reserved slot, notes row, in-place fill | K1, K2, K4, K5, K6 | visual: link / empty state, one link after 3 renders | visual + axe green, 3 viewports x 2 themes, MA baselines unchanged | ✅ |
| T3 | PR with test output and screenshot paths (no merge, no deploy) | — | — | PR open | ⬜ |
| T4 | Pyrite tab counts the L1 run only (L12) | K7 | unit: old-prefix run ignored, L1 run counted | unit green | ✅ |
| T5 | Chart.js 4.4.1 served from `tests/visual/vendor` (L13) | K8 | visual `--repeat-each 3` had 1 failure (goto `load` timeout) | `--repeat-each 3` 0 failures | ⬜ |
