# Plan: visual-deploy-gate

- `.github/workflows/deploy.yml`: `pull_request` trigger; `visual` job (Playwright 1.61.1, Chromium, `--ignore-snapshots`); `deploy` needs both, main
  only; the production queue moves to the deploy job.
- `scripts/deploy-gate.test.mjs`: G1-G4 read from the workflow file. `CLAUDE.md`: deployment line.
- Weighed: Linux baselines as a second set (rejected: every page change needs both sets); a macOS runner (rejected: its system version can differ
  from the owner's Mac, so pixels could still differ).
- Could break: each deploy waits longer for the visual job. Roll back: revert the PR.
- New cost: NO. Other repositories: NO.
