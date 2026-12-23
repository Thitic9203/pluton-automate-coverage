# Plan: visual-suite-repair

- `tests/visual/tabs.visual.spec.cjs`: fixtures (V1), Manual table checks in place of the collapsed-list checks (V2), page height from
  `scrollHeight` (V3).
- `tests/visual/__snapshots__/*.png`: 18 baselines taken again on macOS.
- Could break: nothing on the page (tests only). Baselines are per operating system; the suite runs on the Mac, not in `deploy.yml`.
- New cost: NO. Other repositories: NO.
