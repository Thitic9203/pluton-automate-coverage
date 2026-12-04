# Tasks: automate-all-wording

| # | Task | Rule | Failing test first | Done when | Status |
|---|------|------|--------------------|-----------|--------|
| T1 | Run title: new + legacy titles in `pickLatestRun`, Pyrite `runFilter` | W4, W9 | `ma-progress-core.test.mjs`: new title found; legacy found; newest completed of both wins | unit pass | ✅ #58 3bb8a7c0 |
| T2 | Ticket figure: `automateTicketFigure`, both Functions, Pyrite on field 97 | W6, W7 | `e2e-tickets-core.test.mjs`: No-only and unclassified-only tickets counted | unit pass | ✅ #58 (filters 24026 + 23932 synced by the Functions) |
| T3 | Page wording on OLS / Pyrite / MICA | W1-W3, W5, W6, W8 | `ma-instant-paint.test.mjs`: no "Automate E2E", "Latest E2E", "automated E2E case", "เกณฑ์คัดเลือกเคส E2E" in rendered markup | unit + visual + axe at 3 widths x 2 themes | ✅ #58 (109 unit pass; visual + axe 26/26 twice) |
| T4 | PR, review (OCR delegate), merge, deploy, read back production on 3 tabs | Done when | — | live text checked in browser | ✅ deploy run 47345862592; live HTML has the new text; /api/ols-tickets 200 (97/131), /api/pyrite-tickets 200 (20/25); page needs Google sign-in, UI not opened by the agent |
| T5 | `ols-qa-automate`: rename run title + legacy cleanup | W4 | `qase-round.test.ts` L1 title | PR merged, next round creates the new title | ✅ ols-qa-automate#441 2a3a558c (also stops writing 23932) |
| T6 | `pyrite-qa-automate`: rename run title + legacy cleanup | W4 | its qase round test | PR merged | ✅ pyrite-qa-automate#25 40e96560 |
| T7 | `pluton-ai-agent`: qase-latest-run L1 text, strings in `clients-b`, board wording | W1, W4 | `clients-b.test.mjs` strings | PR merged, board republished | ⬜ |
