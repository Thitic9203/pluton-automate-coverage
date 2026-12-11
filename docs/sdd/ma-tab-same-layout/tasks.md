# ma-tab-same-layout — tasks

- T1 (M1, M2) core reads field 97 + 57 for MA; test `ma-tab-same-layout M1/M2` fails first. ✅
- T2 (M3, M4) MA tab layout + no Jira card + new key; tests `M3/M4` and `M3` old-key. ✅
- T3 (M5) enable field 97 for MA and write it on every case; read back. ✅ 828/828 (607 Automated, 221 To be Automated), field 4 intact
- T4 (M5) isE2E Yes/No on every MA case with the classifier; read back. ✅ 828/828 (239 Yes, 589 No), applyUpdates read back each case; 30-min audit covers MA (pluton-ai-agent #1435)
- T5 visual check 3 viewports × 2 themes; update the MA snapshots. ✅ 6 MA shots regenerated, axe clean (#61); live page 5 Dec 15:09: Automate · MA 29% (74/255), E2E 66, no Jira filter
