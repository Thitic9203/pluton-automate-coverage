# ma-tab-same-layout — spec

> Superseded in part (5 Dec 2026): M4 "Cases counted" names every case of project MA, not four suites — see docs/sdd/ma-every-suite E4.

Owner 5 Dec 2026: "ปรับให้ tab แรกแสดงข้อมูลโดยใช้แนวทางและรูปแบบเดียวกับ 2 tab ที่เหลือ แต่ต่างกันที่ ไม่มี jira filter section",
then "เพิ่มฟิลด์เองและอัปเดตมาให้เสร็จเลย" and "อัปเดต Y N ให้เลยของโปรเจ็คนั้น". Supersedes e2e-only R7 (MA had no isE2E card).

## Scope
The MICA tab (Qase project MA, suites MICA1 · EvMS · ELMS · CBMS). OLS and Pyrite tabs are unchanged.

## Rules
- M1. When the MA tab counts a case as automated, it must read Qase field 97 "Automation Status" = Automated (2), like OLS and
  Pyrite; it must not read the built-in `automation` value any more.
- M2. The MA tab must compute the six numbers (all / isE2E Yes / isE2E No × automated / not) from field 97 and field 57 over the
  four suites, with unclassified shown while > 0.
- M3. The MA tab must show the same blocks as OLS and Pyrite: Automate overview, status cards, isE2E card, case progress,
  latest-run slot and notes. It must not show the Jira ticket card or any Jira filter link. Numbers without the six block are
  never painted (new cache key `mica-ma-overview-six`).
- M4. "Cases counted" must name the four suites, not "every case of the project".
- M5 (data, done in Qase, not code). Field 97 is enabled for project MA with its options unchanged; every MA case gets field 97
  from its old built-in value (automated → Automated, otherwise → To be Automated) and field 57 Yes/No with the classifier's
  one-line footer (pluton-ai-agent `scripts/qase/classify-e2e.mjs`, ISTQB criterion).

## Done when
- `node --test scripts/*.test.mjs` passes, with tests for M1–M4.
- Visual check at 1440 / 900 / 390, dark and light, shows the MA tab with the OLS layout and no Jira filter.
- Qase MA: field 97 lists MA; 828/828 cases carry field 97 and field 57 (read back).
