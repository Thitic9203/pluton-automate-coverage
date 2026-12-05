# ma-tab-same-layout — plan

- `public/ma-progress-core.mjs`: `buildMaOverview` passes `automatedIf: automationStatusAutomated, e2eOnly: true` (M1, M2).
- `public/index.html`: `LIVE_TABS.ma` gets `e2e: true, latest: true`, cache key `mica-ma-overview-six`, a `counted` line (M3, M4);
  no ticket card is attached for MA (only OLS and Pyrite build one).
- Tests: `scripts/ma-progress-core.test.mjs`, `scripts/ma-instant-paint.test.mjs`; visual snapshots `tests/visual/__snapshots__/ma-*`.
- Data (M5): Qase API PATCH custom_field 97 (projects + MA, options sent back unchanged), PATCH each case; isE2E via the repo
  classifier's `planUpdates` / `applyUpdates` (read back each case, other fields untouched).
- No new cost: Qase API and Cloudflare Pages already in use. Touches another repo: no (pluton-ai-agent script used read-only).
- Risk: until M5 finishes, the live MA tab reads few automated cases (field 97 empty).
