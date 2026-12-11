# MICA tab counts every suite of Qase project MA (ma-every-suite)

Owner 5 Dec 2026: "ทำไมจำนวนเคสในแดชบอร์ดไม่ตรงกับใน Qase.io ซึ่งจริงๆ มันต้องตรงนะ", then chose "นับทุก suite".

## Problem

The MICA tab showed 255 cases while the Qase MA repository shows 828. `buildMaOverview` passed
`systems: ['MICA1', 'EVMS', 'ELMS', 'CBMS']`, so cases under the root suites Revamp Teacher and Revamp School admin
(and any root suite added later) were left out (ma-tabs R5, live-qase-tabs "Project scope", ma-tab-same-layout M4).

## Rules

- E1. When the MICA tab is built, the system must count every case of Qase project MA, whatever its suite, so the total
  equals the case count on the Qase MA repository page. Source: owner 5 Dec 2026 above.
- E2. A root suite added to MA later must be counted with no code change. Source: E1 ("ต้องตรง").
- E3. The six numbers, the status counts and the latest run result must be computed over the same E1 case set.
- E4. "Cases counted" and "Case source" must say every case of project MA, not name four suites (replaces ma-tab-same-layout M4).
- E5. The OLS and Pyrite tabs are unchanged. The per-system build (`buildMaProgress`, `ma-progress.json`) is unchanged.

Supersedes for the MICA overview: ma-tabs R5 scope, live-qase-tabs "Project scope" (MA line), ma-tab-same-layout M4.

## Done when

- `buildMaOverview` counts a case in a root suite outside MICA1/EVMS/ELMS/CBMS (unit test).
- The page text says "every case of project MA" (instant-paint and visual tests).
- The live MICA tab shows the same total as the Qase MA repository (828 on 5 Dec 2026), read back in the browser.
