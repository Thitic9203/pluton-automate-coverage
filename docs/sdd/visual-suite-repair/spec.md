# Spec: the visual suite follows the current page (visual-suite-repair)

Source: owner 23 Dec 2026 "ซ่อมชุดเทสต์ภาพเลย". On main 18 of 26 tests of `tests/visual/tabs.visual.spec.cjs` failed.

Causes found:
- The suite still expected the collapsed "เคส Manual" list fed by `/api/manual-cases`; automate-yes-only R5, R5b-R5d and R6 replaced it with
  one table on every tab, built from the tab's own Qase cases. Its fixtures held no Manual case.
- The PNG baselines no longer matched the page.
- The shot covered one 900 px screen only: `html` is `height:100%`, so its box, used as the page height, is always the viewport.

## Rules

- **V1** Fixtures hold Manual cases as Qase returns them: OLS two (field 97 Manual with a reason line, one with a long unbroken title), Pyrite
  one (named by the manual list), MA none. They leave every count, so the totals stay 12, 10 and 20.
- **V2** On every tab the suite checks the Manual table: title, count at the right without overlap ("2 Cases", "1 Case", "0 Cases"), headers,
  rows in order with id link, module and reason, the empty text, controls of at least 44 px on screen, no page overflow.
- **V3** Each shot holds the whole page, from the top.
- **V4** The page is not changed. No test is skipped, no retry or tolerance is added.

## Done when

- 26 of 26 pass twice with the committed baselines, once with one worker and once in parallel; the new baselines were looked at.
