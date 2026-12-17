# dashboard-top-right-tickets — spec

Owner 17 Dec 2026 (pluton-ai-agent chat), screenshot of the OLS tab with the "Case progress" card boxed red and the "Done tickets
with an automated case" card boxed purple: "แดงตัดทิ้ง ม่วงย้ายไปมุมขวาบนของหน้า", then "ทั้ง OLS, Pyrite เลยนะ" and "ส่วนของ Mica
แค่ตัดแดงทิ้ง".

## Scope
The tab body painted by `paintLive` in `public/index.html`: OLS, Pyrite and MICA (MA) tabs share one template (ma-tab-same-layout M3).

## Rules
- R1 The "Case progress" card (bar and the Passed / Not passed / To be automated legend) is removed from all three tabs: OLS, Pyrite
  and MICA. The status cards (TOTAL CASES, PASSED, NOT PASSED, TO BE AUTOMATED) carry the same numbers; no number leaves the page.
  Supersedes the "case progress" block of ma-tab-same-layout M3 and live-qase-tabs.
- R2 On the OLS and Pyrite tabs the "Done tickets with an automated case" card sits at the top-right of the page, in the same row as the
  Automate overview card (the title row stays above, full width) and exactly as tall as that card (owner 17 Dec 2026, screenshot:
  "ให้มันสูงเท่ากันสิ"); it is no longer below the status cards. Its content, Jira links and numbers are unchanged
  (automate-all-wording W6, W7).
- R3 At 1024 px and narrower the columns stack: title row, Automate overview, then the card; no horizontal scroll at 1440 / 900 / 390.
- R4 The MICA tab has no Done-tickets card (ma-tab-same-layout M3) and keeps one full-width column; for MICA only R1 applies.

## Done when
- `node --test scripts/*.test.mjs` passes with tests for R1-R4.
- Visual check at 1440 / 900 / 390 shows the card top-right (1440), stacked (900, 390), and no "Case progress" on any tab.
- The live page after deploy shows the same on OLS, Pyrite and MICA.
