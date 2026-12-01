# Spec — Latest E2E Automation Testing link (OLS and Pyrite tabs)

Source of truth: `Thitic9203/pluton-ai-agent` `docs/sdd/qase-latest-run/spec.md` rule **L7** (owner gate 3, 1 Dec 2026).
This file only maps L7 onto this board. Plan row: `pluton-ai-agent` `docs/sdd/qase-latest-run/tasks.md` T6.

## Rules

- **K1** (L7) — On the OLS and Pyrite tabs the board MUST show a link with the text `Latest E2E Automation Testing` to
  `https://app.qase.io/run/<OLS|Pyrite>/dashboard/<id>`, opened in a new tab (`target="_blank" rel="noopener noreferrer"`).
- **K2** (L7) — The run is looked up live on every open of the tab through the read-only proxy:
  `GET /api/qase/run/<OLS|Pyrite>?search=Latest%20E2E%20Automation%20Testing&limit=10`. No deploy and no data file.
- **K3** (L7) — Only a run whose `title` is exactly `Latest E2E Automation Testing` counts (Qase `search` is a substring
  match); with more than one, the newest (highest) id is linked.
- **K4** (L7) — None found: no link, and the notes row `Latest run` reads `ยังไม่มี Latest run`. A failed lookup shows no
  link and the notes row says the lookup failed (never a stale or guessed link).
- **K5** (global rule 16/19) — The link slot is reserved in the tab header in every state, so the link appearing never
  moves the layout; tap target >= 44 px; colours from existing tokens in both themes; font size and spacing from the
  existing scale; no horizontal scroll; a repaint never adds a second link.
- **K6** — MA tab unchanged.
- **K7** (L12) — The Pyrite tab (`buildPyriteOverview`) MUST count only completed runs titled exactly
  `Latest E2E Automation Testing` (it counted runs starting `Pyrite Automate ·`, which L2/L8 delete). Ticket test runs and
  any other title stay out (pyrite-automation-only R1 intent kept). The OLS tab has no title filter (every completed run,
  newest per case), so it needs no change.
- **K8** (L13) — The visual tests MUST serve `chart.js` (same version and URL the page imports,
  `https://cdn.jsdelivr.net/npm/chart.js@4.4.1/auto/+esm`) from `tests/visual/vendor/`, like fonts, GSAP and axe
  (visual-flake R1-R4), so no visual test waits on the live CDN. Proof: `--repeat-each 3` with 0 failures, no retry, no
  raised timeout. Root cause measured 1 Dec 2026: `ma @ 390px · dark` failed `page.goto` waiting for `load`; Chart.js was
  the only resource still fetched from the network.

## Edge cases

- Lookup returns after a newer render or after the user switched tab: ignored (render sequence).
- Lookup answers before / after the numbers: the live paint waits for it (like the ticket card); a cached paint shows
  the reserved, empty slot and fills it in place.

## Done when

- Unit test of the pick function: exact title only, newest id, none, bad input.
- Visual suite: 3 viewports x 2 themes, OLS fixture with a Latest run (link state), Pyrite without (empty state), axe 0,
  MA baselines unchanged; a re-render test shows exactly one link after 3 renders.
- `node --test scripts/*.test.mjs` green; unit test: only the L1 title counts on Pyrite (K7).
- Visual suite `--repeat-each 3`: 0 failures (K8).
