# Spec: the Pyrite tab counts Automate Yes cases only

Owner 15 Dec 2026 (pluton-ai-agent chat): "ข้อไหนเป็น manual ปรับ isAutomation - No แล้วอัปเดตไว้ในแดชบอร์ดด้วย ... ว่าเพราะไร" and
"เท่ากับว่าในแดชบอร์ดและ artifact จะนับแค่เคส Automate Yes".

## Rules
- R1 A case listed on `docs/automate/manual-cases.json` of pluton-ai-agent (read through `/api/manual-cases`) is Automate = No. On the
  Pyrite tab every listed `PYRITE-<id>` leaves every count: total, Automated, To be automated, passed / not passed, the six numbers.
- R2 The listed case still shows, with its reason, in the tab's collapsed "เคส Manual" section (unchanged).
- R3 When `/api/manual-cases` cannot be read, the tab counts every case as before (fail open) and the build says so in its result
  (`manualExcluded: null`), so the board parity check (pluton-ai-agent board-coverage-parity) never compares a list it did not read.
- R4 (replaced 16 Dec 2026) OLS rows of the list carry no Qase case id (codes such as `REC-003`), so the OLS tab cannot use the list.
  It uses the Qase fact instead: an OLS case whose Automation Status (custom field 97) is Manual (`1`) is Automate = No and leaves
  every count of the OLS tab (total, Automated, To be automated, passed / not passed, the six numbers), like R1 for Pyrite. The
  result carries `manualExcluded` = the number of such cases. Field 97 is the one Manual fact in pluton-ai-agent
  (ols-automate-to-100 A14). Source: owner 16 Dec 2026 (pluton-ai-agent chat) "แดชบอร์ดควรนับเฉพาะเคส Automate Yes แต่ spec ทำแค่แท็บ
  Pyrite" / "แก้จ้า OLS ด้วยจ้า".
- R5 The OLS "เคส Manual" section (R2) is unchanged: it shows the OLS rows of the manual list with their reasons.

## Done when
- Unit test: a Pyrite case on the list is out of total, waiting and the six numbers; with no list the counts are unchanged.
- Live: the Pyrite tab total equals the Qase live case count minus the listed Pyrite cases.
- (R4) Unit test: an OLS case with field 97 = Manual is out of total, waiting and the six numbers. Live: the OLS tab total equals the
  Qase OLS case count minus its field 97 = Manual cases.
