# Spec: card-fetch-timeout

Owner gate 3, 11 Dec 2026 ("อนุมัติ T10–T13"), from pluton-ai-agent `docs/sdd/board-coverage-parity` R6b.6.

## Why

On 11 Dec 2026 a live read in the owner's Chrome kept showing "Measured 04:07 PM · updating from Qase…" and never finished.
`renderLive` awaits the ticket card (`await card`) before the live paint, and `ticketsCard()` fetched `/api/ols-tickets` /
`/api/pyrite-tickets` with no timeout, so a card request that never answers holds the fresh Qase numbers forever.
This is the likely cause; it was not reproduced on the server side (the Functions answered in 0.2 s that night).

## Rules

- **R1** The ticket-card fetch carries `AbortSignal.timeout(TICKETS_TIMEOUT_MS)` (10 s, the same bound as one Qase page). On timeout the
  card shows "Ticket figure not available (…)" and the live Qase numbers paint, the cache is written and the pill reads
  "Refreshes each time you open this tab".

## Done when

- A test where the card fetch never answers finishes the paint with no "updating from Qase".
- Deployed to production; one live read finishes with no "updating".
