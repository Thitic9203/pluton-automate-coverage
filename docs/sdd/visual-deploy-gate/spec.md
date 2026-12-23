# Spec: deploy waits for the visual suite (visual-deploy-gate)

Source: owner 23 Dec 2026 "เพิ่มด่านก่อน deploy"; global rule 18 (the deploy job needs every test job). The suite had been red on main
unseen, because `deploy.yml` ran unit tests only (visual-suite-repair).

- **G1** The production deploy must not start unless the unit job and the visual job both passed on that commit.
- **G2** The visual job runs all 26 tests with every check except the pixel compare: the baselines are macOS renders and the runner is Linux.
  Nothing may turn a red run green (no retry, skip, filter or continue-on-error). The pixel compare stays a run on the Mac before a page change.
- **G3** A pull request runs both test jobs, so a failure shows before merge. It never deploys and reads no secret. A manual run on another branch
  runs the tests and does not deploy.
- **G4** Only the deploy job holds the `deploy-production` queue, so a pull request never delays a deploy.
- **G5** Free only: public repository, standard GitHub-hosted runner.

Edge case: npm or the browser download is down, so the visual job is red and nothing deploys. Run the workflow again when it is back.

## Done when

- `scripts/deploy-gate.test.mjs` passes; the pull request shows both jobs green and the deploy job skipped; the run on main shows the deploy
  starting after both.
