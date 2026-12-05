# Tasks: status-follows-automation

- [x] T1 (S1, S2, S4): tests first (not-automated + passed result → waiting), then the status loop change.
- [x] T2 (S3 done-when): deploy, read back each tab: PASSED + NOT PASSED = Automated, TO BE AUTOMATED = hero.
  5 Dec 2026, deploy run 47500997065 (51c476d); the deployed ma-progress-core.mjs run against live /api/qase:
  MA 828: Automated 607 = 593 + 14, to be automated 221 = 221; OLS 863: 482 = 367 + 115, 381 = 381;
  Pyrite 1096: 141 = 134 + 7, 955 = 955.
