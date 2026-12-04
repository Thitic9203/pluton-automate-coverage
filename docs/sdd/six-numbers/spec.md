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
