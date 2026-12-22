# Spec: the Pyrite tab counts Automate Yes cases only

Owner 15 Dec 2026 (pluton-ai-agent chat): "ข้อไหนเป็น manual ปรับ isAutomation - No แล้วอัปเดตไว้ในแดชบอร์ดด้วย ... ว่าเพราะไร" and
"เท่ากับว่าในแดชบอร์ดและ artifact จะนับแค่เคส Automate Yes".

## Rules
- R1 A case listed on `docs/automate/manual-cases.json` of pluton-ai-agent (read through `/api/manual-cases`) is Automate = No. On the
  Pyrite tab every listed `PYRITE-<id>` leaves every count: total, Automated, To be automated, passed / not passed, the six numbers.
- R2 The listed case still shows, with its reason, in the tab's collapsed "เคส Manual" section (unchanged).
- R3 When `/api/manual-cases` cannot be read, the tab counts every case as before (fail open) and the build says so in its result
  (`manualExcluded: null`), so the board parity check (pluton-ai-agent board-coverage-parity) never compares a list it did not read.
- R3a (22 Dec 2026) Before R3 applies, the list read must be tried again and hedged the same way as the Qase pages (`retryable`,
  `hedged`: ma-tabs R28, R40). Measured 22 Dec 2026 09:36: one read hung for the full 10 s, the tab showed 1934 cases instead of 1826
  while the board showed 1826; six reads right after took 0.06-0.5 s.
- R4 (replaced 16 Dec 2026) OLS rows of the list carry no Qase case id (codes such as `REC-003`), so the OLS tab cannot use the list.
  It reads the Qase case instead. An OLS case is Automate = No only when both hold: Automation Status (custom field 97) is Manual
  (`1`) and its description carries a reason line `Manual (<kind>): <reason>` (written by the ols-qa-automate Manual script, e.g.
  Qase 557, 858, 964). Such a case leaves every count of the OLS tab (total, Automated, To be automated, passed / not passed, the six
  numbers), like R1 for Pyrite; the result carries `manualExcluded` = their number. A field-97 Manual case with no reason line stays
  counted as To be automated: ols-qa-e2e `scripts/lib/automation-sync.ts:25` writes Manual for every case that has no script yet, so
  field 97 alone does not mean "cannot be automated" (measured 16 Dec 2026: 83 Manual, 13 with a reason line). Source: owner 16 Dec
  2026 (pluton-ai-agent chat) "แดชบอร์ดควรนับเฉพาะเคส Automate Yes แต่ spec ทำแค่แท็บ Pyrite" / "แก้จ้า OLS ด้วยจ้า".
- R5 (16 Dec 2026) The OLS tab shows the R4 cases as an open section under the numbers, built from the same Qase read (never a
  second list): a heading that says these Manual cases are not counted in the numbers above, then one table with a header row that
  stays pinned while the table scrolls, columns `ID` (link to `https://app.qase.io/case/OLS-<id>`, new tab), `ชื่อเคส`, `โมดูล`
  (the case's Qase suite title; `—` when the suite read fails, which never fails the tab) and `เหตุผล` (the reason line in short
  Thai: the text after `Manual (…):`, cut before ` · `, file references in brackets dropped). 25 rows a page by default; a page-size
  choice of 25 / 50 / 75 / 100 and previous / next page buttons with "หน้า n / m". No R4 case = one line "ไม่มีเคส Manual".
  Source: owner 16 Dec 2026 "ในแดชบอร์ดต้องมี section ตารางที่บอกว่าเคส manual ไม่ถูกนับรวมในสถิติข้างต้น ... พินหัวคอลัมน์ แสดง ID ที่กดลิงก์ไปใน
  Qsse.io ได้ และชื่อเคส และโมดูล และเหตุผล แบบภาษาไทยนะ" and "ตาราง แสดง default = 25 รายการและมีเพจจิเนชั่นไป 50 75 100".

- R6 (16 Dec 2026) One rule and one table for all three tabs, MA (Mica), OLS and Pyrite: R4 (field 97 Manual with a reason line
  leaves every count) and R5 (the table, Qase link `https://app.qase.io/case/<CODE>-<id>` with the tab's Qase code MA / OLS /
  PYRITE) apply to each tab the same way, from one shared function. On Pyrite a case listed under R1 also leaves the counts; its
  reason is the case's own reason line when it has one, else the list's reason. R3 is unchanged for Pyrite: when the list cannot be
  read, Pyrite counts every case and `manualExcluded` is null. The list-based "เคส Manual" `<details>` (R2) is replaced by the R5
  table on every tab. Source: owner 16 Dec 2026 "ตารางและ logic ของ 3 tab ใช้เหมือนกันนะ ทั้ง Mica, OLS, Pyrite".

- R5b (16 Dec 2026, amends R5 and R6) The section and table read in English, professional wording: title "Manual Test Cases
  Excluded from Automation Coverage" with the row count, one line under it "These cases cannot be automated or cannot run on the DEV
  environment, so they are not counted in the figures above."; columns `Case ID`, `Test Case`, `Module`, `Reason` (the reason text stays
  as written in Qase, Thai). Rows are ordered so cases with the same reason sit together: by the reason text (Thai collation), then by
  Qase id. Rows per page is a dropdown menu (a button that opens a list of 25 / 50 / 75 / 100; not a native `<select>`, global UI rule),
  default 25, with `Page n of m` and Previous / Next. Every row shows a module: the case's Qase suite title, and a case with no suite is
  moved into its correct Qase suite at the source (never a guessed label in the dashboard); `—` stays only as the failed-read fallback.
  Source: owner 16 Dec 2026 "หัวตารางและหัว section ใช้อังกฤษทั้งหมด และปรับดีไซน์ของ pagination เป็น dropdown และทุกเคสต้องมีโมดูลที่ถูกต้องไม่เว้นว่าง
  การเรียงเคส เรียงตามเหตุผลกลุ่มเดียวกันอยู่ต่อกัน" and "ปรับชื่อหัว section ให้มืออาชีพกว่านี้".

- R5c (16 Dec 2026) Every control of the Manual table (rows-per-page button, its list options, Previous / Next) is at least 44 px
  tall (buttons also 44 px wide) as rendered on screen. The page body is zoomed by `--ui-scale` (0.7, ui-scale-70 R1), so the CSS
  sizes are `calc(44px / var(--ui-scale))`, the same way `#app` sizes its height (ui-scale-70 R3). Source: global UI rule 19 (tap target
  >= 44 px); measured live 16 Dec 2026: 31 px; owner "แก้เลย".

## Done when
- Unit test: a Pyrite case on the list is out of total, waiting and the six numbers; with no list the counts are unchanged.
- Live: the Pyrite tab total equals the Qase live case count minus the listed Pyrite cases.
- (R4) Unit test: an OLS field-97 Manual case with a reason line is out of total, waiting and the six numbers; one without a reason
  line stays To be automated. Live: the OLS tab total equals the Qase OLS count minus the Manual cases with a reason line.
- (R5) Unit test: the table renders ID links, the four Thai headers, 25 rows a page and the 25/50/75/100 choice. Live: the OLS tab
  shows the section with the R4 cases.

- R5d (17 Dec 2026) The Manual table's net count sits at the right-hand end of the title row as "<n> Cases" ("1 Case" for one, "0 Cases"
  for none), in the same monospace as before, never wrapped and never overlapping the title; the title keeps the left and wraps
  on its own when the row is narrow. The count is the number of rows the table lists (the same `list.length` as R5). Source: owner
  17 Dec 2026 (pluton-ai-agent chat), screenshot of the OLS tab where "18" overlapped the cut title: "บอกจำนวนสุทธิไว้ที่ขวามือเช่น 18 Cases".
