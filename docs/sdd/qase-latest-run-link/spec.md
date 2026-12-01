# Spec — Latest E2E Automation Testing link (OLS and Pyrite tabs)

Source of truth: `Thitic9203/pluton-ai-agent` `docs/sdd/qase-latest-run/spec.md` rule **L7** (owner gate 3, 1 Dec 2026).
This file only maps L7 onto this board. Plan row: `pluton-ai-agent` `docs/sdd/qase-latest-run/tasks.md` T6.

## Rules

- **K1** (L7) — On the OLS and Pyrite tabs the board MUST show a link with the text `Latest E2E Automation Testing` to
  `https://app.qase.io/run/<OLS|Pyrite>/dashboard/<id>`, opened in a new tab (`target="_blank" rel="noopener noreferrer"`).
- **K2** (L7) — The run is looked up live on every open of the tab through the read-only proxy:
  `GET /api/qase/run/<OLS|Pyrite>?search=Latest%20E2E%20Automation%20Testing&limit=100&offset=…`, paged until the answer's
  `filtered` (else `total`) so the newest id is never cut by a page size (review L2). No deploy and no data file. The
  proxy caches each GET at the edge for 60 s (live-qase-tabs R13): a run recreated in Qase can take up to 60 s to be
  linked. Accepted window (review L3), the same one every number on the board already has.
- **K3** (L7) — Only a run whose `title` is exactly `Latest E2E Automation Testing` counts (Qase `search` is a substring
  match). Among those, the newest (highest id) **completed** run (`end_time` set) is linked; only when none is completed,
  the newest open one (review L1: a round still posting results must not replace the finished run).
- **K4** (L7) — None found: no link, and the notes row `Latest run` reads `ยังไม่มี Latest run`. A failed lookup shows no
  link and the notes row says it could not read from Qase (never a stale or guessed link, never stuck on
  "checking Qase…"): HTTP 5xx (after the usual retries), 429 (after Retry-After retries), `status: false`, or a body whose
  `result.entities` is not a list or whose count is not a number (review M3).
- **K4a** (review M2, tab-load-5s R7) — The lookup never delays the numbers: the live numbers (or the load error) paint
  exactly as before; the link and notes row are filled in place when the lookup answers, in the reserved slot.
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

- **K9** (review M1) — Merged together with T7 (owner timing): the Pyrite count (K7) needs the first Latest run that T7 creates.

## Edge cases

- Lookup returns after a newer render or after the user switched tab: ignored (render sequence).
- Lookup answers before / after the numbers: whichever paint is on screen shows the current lookup state; a later answer
  fills the slot and notes row in place (K4a), so neither paint waits for the other.

## Done when

- Unit test of the pick function: exact title only, newest id, none, bad input.
- Visual suite: 3 viewports x 2 themes, OLS fixture with a Latest run (link state), Pyrite without (empty state), axe 0,
  MA baselines unchanged; a re-render test shows exactly one link after 3 renders.
- `node --test scripts/*.test.mjs` green; unit test: only the L1 title counts on Pyrite (K7).
- Visual suite `--repeat-each 3`: 0 failures (K8).
