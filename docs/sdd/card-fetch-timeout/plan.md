# Plan: card-fetch-timeout

- `public/index.html`: `TICKETS_TIMEOUT_MS = 10000` beside `MA_PAGE_TIMEOUT_MS`; `ticketsCard()` fetch gets `signal: AbortSignal.timeout(TICKETS_TIMEOUT_MS)`.
  The existing catch already turns any error into "Ticket figure not available".
- `scripts/ma-instant-paint.test.mjs`: `load()` takes an optional fetch and AbortSignal.timeout; new test with a never-answering card.
- Weighed: painting before awaiting the card was not chosen; the R16 note wants the live paint to carry the fresh card, and the timeout
  bounds that wait. Cost: none. May break: a card slower than 10 s now shows "not available" for that open.
