# Spec: six-numbers — all / IsE2E Yes / IsE2E No, each automated vs not (OLS + Pyrite tabs)

Source of truth: pluton-ai-agent `docs/sdd/script-prep-flow/spec.md` R17 (owner popups 2-3 Dec 2026, gate 3 passed 3 Dec 2026,
"อนุมัติ T1-T16 (แนะนำ)"), research `docs/wayfinder/script-prep-flow/research/T2.md` §4 (option (a)), tasks T7.
Amends e2e-only R5 / #52 ("No and project-total figures removed") for the new card only; the Yes-only status block stays.

## Rules

- **S1** When the OLS or Pyrite tab loads, the page must show, above the Yes-only status cards, one card with three figures:
  All cases, IsE2E = Yes, IsE2E = No; each "automated / total" with its percent and a bar (automated vs not). Source: R17.
- **S2** "Automated" = Qase field 97 "Automation Status" holds `2`, read as a list (any entry), for OLS and Pyrite both; the
  Pyrite test-title id list (`/api/pyrite-automated`) is not read by the tab any more. Source: R17, R8a; T2 §4.2.
- **S3** Unclassified (no / empty field 57) is counted in All cases and named in one note line while > 0, never as a fourth figure.
- **S4** An unknown field 57 value fails the build (e2e-only R6, unchanged).
- **S5** The cache keys are renamed (`pluton-ols-overview-six`, `pluton-pyrite-overview-six`) and a payload whose six numbers are
  missing or do not add up to the e2e totals is never painted (e2e-only R8 pattern). Source: T2 §4.4.
- **S6** The ticket cards, the Latest run link and the Yes-only status block are unchanged. Source: T2 §4.5-4.6.

## Edge cases

- 0 cases in a bucket: `0 / 0 automated 0%`, empty bar. A share under 1% reads `<1%`.
- One unclassified case: "1 case" (singular).

## Done when

- `node --test scripts/*.test.mjs` passes with the six-number tests; visual baselines (3 widths x 2 themes) + axe pass.
- Local core run against live Qase gives the same six numbers as the board Automate E2E tab (T6).
- No deploy from this work (repo CLAUDE.md: production only; the brief allows no production deploy). The owner's merge deploys.

## Amendment 4 Dec 2026: details like the board's Automate E2E tab

Owner: "ต้องมีรายละเอียด Automate E2E · OLS · Pyrite แบบใน artifact เลยนะ จัดระเบียบการจัดวาง การออกแบบมาให้เหมาะสม".
Phase 1 = Qase data only (owner popup 4 Dec, "Qase ก่อน แผนงานและ PR ทีหลัง"). The plan-progress and Pull requests sections need a
`GITHUB_TOKEN` that can read pluton-ai-agent: phase 2, after the owner widens the token. Layout source: the board tab Automate E2E
(pluton-ai-agent board generator); owner 3 Dec "เอาเปอร์เซนต์มาเป็นหลัก วงเล็บด้วยจำนวน".

- **S7** The six-number card becomes the "Automate E2E · <project>" overview: a hero (Automated % of all cases, `(N เคส)`, then
  "To be automated X% (N เคส) · ทั้งหมด N เคส") with one wide bar, and two bar rows, "เคส E2E · ทดสอบทั้ง flow" (IsE2E Yes) and
  "เคสย่อย · ไม่ใช่ E2E" (IsE2E No). Each row says "Automated X% (a/n) · To be automated Y% (m)". Percent first, count in brackets.
- **S8** Percents use largest-remainder rounding so each pair adds to 100; a non-zero part never reads 0 (`<0.1`), a part short of the
  total never reads 100 (`>99.9`); a zero total reads 0 and draws no fill.
- **S9** A legend (Automated / To be automated) and the unclassified note sit under the rows; the source note names the Qase project
  and the field meanings (isE2E Yes / No, Automation Status = Automated).
- **S10** One latest-run line: "รอบทดสอบล่าสุด" with the run title and when it completed (from the loaded run; "ยังไม่มีรอบทดสอบ"
  when none). Passed / not passed counts stay in the status cards below, so no number appears twice.
- **S12** *(4 Dec 2026, owner: the Latest run runs every automated case, E2E or not; pluton-ai-agent qase-latest-run L4 amended, T13.)*
  The OLS and Pyrite status cards (Total / Passed / Not passed / To be automated) count every case of the project, not only
  IsE2E = Yes: passed / not passed come from each case's newest result in the Latest run; a case that is not automated is "To be
  automated". The first card reads "Total cases" and equals the overview's "ทั้งหมด N เคส". The page rejects numbers whose
  `cases.total` differs from `e2e.projectTotal`. The ticket cards stay Yes-based.
- **S11** Layout: hero and rows side by side at >= 900 px, stacked below; tokens only, no new colours; links >= 44 px tall;
  nothing clipped at 390 / 900 / 1440 px in light and dark.

Done when: unit tests for the percent helper (sum 100, `<0.1`, `>99.9`, zero total) and the overview markup fail first, then pass;
visual baselines 390 / 900 / 1440 x light / dark updated and axe 0; the numbers equal the board tab's six numbers (T6).
