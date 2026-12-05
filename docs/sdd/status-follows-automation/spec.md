# Case status follows Automation Status (status-follows-automation)

Owner 5 Dec 2026: "ตรวจสอบและแก้ไขให้ถูกต้อง" about the tab numbers not adding up: Automated (field 97) did not equal
PASSED + NOT PASSED.

## Problem (measured 5 Dec 2026 through /api/qase)

`buildOverview` (public/ma-progress-core.mjs) classified a case by its run result first (live-qase-tabs R3): a case whose
field 97 "Automation Status" is Manual (1) or To be Automated (3) still counted PASSED or NOT PASSED when a used run
listed it. Field 97 options: 1 Manual, 2 Automated, 3 To be Automated.

- OLS: Automated 482, PASSED + NOT PASSED 499. 17 not-automated cases sit in the 2 runs used, e.g. 455-457
  (L2-AXX-023/026/028, field 97 Manual, blocked in run 47).
- Pyrite: Automated 141, 143. Cases 2869 and 2940 (field 97 Manual, failed in run 126).
- MA: 40 cases with field 97 To be Automated passed in run 4 "Revamp E2E Regression Dec 2026" (e.g. 6387, 6388).

So the hero "To be automated 381" and the card "TO BE AUTOMATED 364" disagreed on the same tab.

## Rules

- S1. When a case is not automated (field 97 has no "2"), the system must count it TO BE AUTOMATED, whatever result a
  run holds for it. Source: the card's own definition "no automated test script yet" and the hero/six numbers, which
  already read field 97 (ma-tab-same-layout M1, script-prep-flow R17); owner 5 Dec 2026 above.
- S2. When a case is automated, the existing R3 classification applies unchanged: passed result → PASSED; any other
  result → NOT PASSED (failed / skipped / other); no result → NOT PASSED · not run.
- S3. On every tab PASSED + NOT PASSED must equal Automated, and TO BE AUTOMATED must equal the hero's To be automated.
- S4. The per-type breakdown uses the same status. OLS, Pyrite and MA all follow S1-S3.

Replaces live-qase-tabs R3 ("result first") for the overview tabs.

## Done when

- Unit test: a not-automated case with a passed result counts TO BE AUTOMATED; an automated one with no result is not run.
- Live: on each tab PASSED + NOT PASSED = Automated and TO BE AUTOMATED = hero To be automated.
