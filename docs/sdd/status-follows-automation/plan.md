# Plan: status-follows-automation

## Files

- `public/ma-progress-core.mjs` `buildOverview` status loop: `if (!isAutomated(c)) → waiting` before reading the result.
- `scripts/ma-progress-core.test.mjs`: R31 test (case 6 not automated with a passed result now waits) and any test that
  expected a not-automated case with a result to count.

## Choices weighed

- Rewrite field 97 for the cases that have results: rejected, field 97 is kept in step with the scripts by the
  ols-qa-automate / pyrite sync, and Manual / To be Automated is their true state.
- Hide the hero instead: rejected, both numbers describe the same thing and must agree (S3).

## Risks

- PASSED drops by the not-automated passed cases (MA most: 40). No new dependency, no cost.
