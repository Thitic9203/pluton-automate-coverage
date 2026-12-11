# Tasks: done-tickets-all-scope

- [x] T1 (D1, D3, D5): unit tests expect a Done key with no linked case in `done` (fail first), then `ticketFigure` change.
- [x] T2 (D4): page sub line; instant-paint and visual expectations first.
- [x] T3 (done-when): deploy, read back both live endpoints against the scope filter counts.
  5 Dec 2026, deploy run 47500023271 (74c0fd4): /api/ols-tickets done 814, withAutomatedCase 96 (11.8%) = Jira filter 23931
  count 814 and 23932 count 96; /api/pyrite-tickets done 63, withAutomatedCase 20 (31.7%) = filter 24025 count 63 and 24026
  count 20. Live page cards read "96 of 814 tickets" and "20 of 63 tickets" with the D4 sub line.
