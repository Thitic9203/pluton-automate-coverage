# Spec — OLS and Pyrite tabs count E2E cases only

Source: owner, 1 Dec 2026: "บอร์ดนี้ คัดเฉพาะเคส E2E ใน OLS, Pyrite", "เป้าหมายเพื่อปรับลดจำนวนเคส และคัดเฉพาะ E2E จริงๆ
ไม่ใช่เอาทุกเคส", "บอกในแดชบอร์ดด้วยว่า ใช้เกณฑ์อย่างไรในการคัดเลือกเคส E2E", and "ทำ T8 แดชบอร์ดไปพร้อมกันเลย". Parent
spec: Thitic9203/pluton-ai-agent `docs/sdd/e2e-only-cases` rules E1, E2, E2a, E2b, E3, E5, E5b (gate 3 approved by
the owner 1 Dec 2026), task T8. Amends live-qase-tabs R3/R3a (case scope) and pyrite-automation-only R4 for the OLS and
Pyrite tabs only. MA is unchanged.

## Facts (read from Qase 1 Dec 2026, read only)

- Qase custom field id 57 "IsE2E" (selectbox: `"1"` = Yes, `"2"` = No) is enabled for OLS and Pyrite (parent T1).
- A case with no value has **no entry** for id 57 in `custom_fields` (it is not an empty string). Counts at the time
  of writing: Pyrite 2,394 cases = 3 Yes, 152 No, 2,239 no value; OLS 774 cases = 774 no value (classification in
  progress).
- Each case's Jira ticket is a Qase tag holding the key: Pyrite 316 `PYR-*` + 1,285 `NCBS-*` tags, 793 cases with no
  ticket tag; OLS 594 `OLS-*` tags, 227 with none, 42 cases with more than one ticket tag.

## Definitions

- **Yes / No / unclassified** — field 57 value `"1"` / `"2"` / no field 57 entry (or an empty value). Any other value is
  an error (R6).

## Rules

- **R1** — When the OLS or Pyrite tab computes its numbers, the system must count only cases whose field 57 is Yes:
  Total, PASSED, NOT PASSED (and its breakdown), TO BE AUTOMATED, the percents, the Case progress bar and legend and the
  Cases by type card all use the Yes cases only, with the same run walk and classification as before (live-qase-tabs
  R2–R4, R3a; pyrite-automation-only R1–R4). Source: parent E5.
- **R2** — `passed + notPassed + waiting` must equal the Yes total, else the tab shows the error and no numbers
  (live-qase-tabs R3 sum check, unchanged).
- **R3** — When at least one case of the project is unclassified, the tab must show that count as its own figure labelled
  "ยังไม่จัดประเภท" with the project's whole case count, and must never count it as Yes. When the count is 0 the
  figure is not shown. A No count is shown beside it, so Yes + No + unclassified = every case of the project. Source:
  parent E5 ("Unclassified cases are shown as their own count until zero, never as Yes").
- **R4** — The notes row must name the filter on its own line: "Cases counted" = only cases with Qase field "IsE2E" = Yes.
  Source: parent E5 ("The tab notes row names the filter").
- **R5** — Each of the OLS and Pyrite tabs must show, as plain Thai text on the page itself (not only a link), how a case
  is chosen as E2E:
  - **R5a** Yes = the case tests one whole business process from start to finish through the integrated system, as the
    user does it, through the user's screens (ISTQB Glossary, "end-to-end testing"; parent E2).
  - **R5b** No = it checks one screen detail, text, format, a single validation or error message, a toast / popup, a
    permission check or plain login on its own, or a process that runs only through API calls (parent E2, E2a, E5b).
  - **R5c** Duplicates of the same process to the same end state were removed; the most complete case is kept (parent E2b).
  - **R5d** The AI classifies each case with a one-line reason kept in the case description, footer
    `isE2E: Yes|No — <reason>`; every case is audited every 30 min and a value that does not match the E2 decision is corrected by the AI, whoever set it
    (parent E9, which supersedes E3; owner 1 Dec 2026 "ไม่ใช่ให้ใครมาปรับก็ได้").
- **R6** — When a field 57 value is not `"1"`, `"2"` or empty, the tab must fail with the reason (no numbers), the same way
  as an unknown Test Case Type (ma-tabs R35 pattern): a wrong value is never silently dropped.
- **R7** — The MA tab must not change: no field 57 filter, no unclassified figure, no criterion text.
- **R8** — The cache keys of the OLS and Pyrite tabs must change (`mica-ols-overview-e2e`, `pluton-pyrite-overview-e2e`), so
  a browser never paints the old all-cases numbers as if they were E2E-only (live-qase-tabs R8).
- **R9** — Layout follows global rule 16 and live-qase-tabs R14/R15: tokens only, light + dark, no horizontal scroll at
  390 / 900 / 1440 px, text never clipped, axe 0 violations; the criterion block is always visible, never collapsed
  (owner: "บอกในแดชบอร์ด").
- **R10** — No new paid service, no new secret, no change to Pages Functions or Jira filters (parent E8, global rule 3).

## Ticket figure (decided 1 Dec 2026)

Source: parent spec edge case "the board ticket figure counts only tickets with at least one Yes case", parent E5
("Unclassified cases are shown as their own count until zero, never as Yes"); decisions relayed by the main thread on the
owner's approved spec 1 Dec 2026 (Q1 yes, Q2 own count, Q3 computed in this repo). Amends pyrite-tab-pluton R4b/R4c and
supersedes live-qase-tabs R16 (OLS card no longer reads the ols-qa-e2e `site-data` file).

Facts used: a case's ticket is its Qase tag. `NCBS-<n>` is the old key of `PYR-<n>` (Jira resolves NCBS-158 to PYR-158,
read 1 Dec 2026), so a Pyrite tag `NCBS-<n>` counts as `PYR-<n>`. OLS cases use `OLS-<n>` tags.

- **R11** — A Done ticket is an *E2E ticket* when at least one Qase case tagged with its key is Yes. The card's denominator
  `done` MUST count only E2E tickets among the Done tickets in scope (Pyrite: Jira filter 24025; OLS: Jira filter 23931).
- **R12** — The numerator `withAutomatedCase` MUST count the E2E tickets that have at least one Yes case that is automated by
  the same rule the tab uses: Pyrite = case id named by a pyrite-qa-e2e test title (pyrite-automation-only R1); OLS = field
  97 "Automation Status" = Automated (live-qase-tabs R3a). A ticket whose only automated cases are No does not count.
- **R13** — A Done ticket with no Yes case and at least one unclassified case MUST be returned as `unclassified` and shown on the
  card as its own count ("ยังไม่จัดประเภท N tickets") while N > 0; it is never in `done` or `withAutomatedCase`. A Done ticket
  whose cases are all No, or that has no tagged case, is in neither.
- **R14** — The card MUST say, in one line, that it counts only Done tickets with at least one E2E (Yes) case, so its numbers
  differ from the Jira filters linked under it (Pyrite 24025, OLS 23931 and 23932, which list the Done scope before the E2E
  filter). The response also carries `doneInScope` (all Done keys of the scope filter) and the card shows it.
- **R15** — Pyrite: `/api/pyrite-tickets` computes R11–R13 in the Pages Function, reading every Pyrite case from Qase with the
  existing `QASE_API_TOKEN` (100 per page, pages in parallel); it keeps the 5-min edge cache and keeps rewriting filter 24026
  to the numerator keys (pyrite-tab-pluton R4d, so 24026 equals the card's numerator).
- **R16** — OLS: a new Pages Function `GET /api/ols-tickets` computes the same figure from Jira filter 23931 (`JIRA_BASIC`) and
  Qase project OLS (`QASE_API_TOKEN`), edge-cached 5 min, GET/HEAD only, `{ measuredAt, done, withAutomatedCase, percent,
  unclassified, doneInScope, filters: { automated: 23932, all: 23931 } }`. It never writes a Jira filter: 23931/23932 stay
  owned by the ols-qa-e2e publisher (ols-tickets-publish R7). No change in ols-qa-e2e.
- **R17** — Fail closed (pyrite-automation-only R5 pattern): when Jira, GitHub or any Qase page cannot be read, or a field 57
  value is unknown (R6), the function answers non-200 with the reason and no number, and the card shows "Ticket figure not
  available (<reason>)".
- **R18** — Subrequests stay under the Cloudflare free limit of 50 per call: Pyrite = Jira pages + 1 GitHub + 2 filter + ceil(cases
  / 100) Qase pages (28 on 1 Dec 2026: 2,394 cases); OLS = Jira pages (7 for 684 keys) + 8 Qase pages. No new paid service or
  secret (R10).

## Edge cases

- A Yes case with no run result and no script → TO BE AUTOMATED (unchanged classification).
- A No case that a run or script still covers → not counted anywhere on the tab (it leaves the board; its script is removed
  by parent E6 in the test repos).
- Every case unclassified (OLS today) → Yes total 0: cards read 0, the unclassified figure shows the whole project, the bar
  shows no segment, Cases by type shows no rows but the Total row (0).
- Field 57 value returned as a number (`1`) instead of a string → treated the same as `"1"` (compared as text).

## Done when

- Unit tests (fail first): No and unclassified cases leave every bucket; unclassified / No counts returned; unknown value
  fails; MA unaffected; Pyrite automated-id path still filtered.
- Visual + axe suite green with new baselines for OLS and Pyrite at 390 / 900 / 1440 × light / dark; MA baselines unchanged.
- Criterion text (R5) present on both tabs; notes row names the filter (R4).
- PR open to main with OCR delegation coverage recorded; not deployed by this task (owner deploys after review).
- Ticket figure: unit tests for R11–R13, R17 (tags, NCBS alias, unclassified, all-No, unknown value) and both functions; page tests for
  the R13/R14 card lines; visual + axe green.
