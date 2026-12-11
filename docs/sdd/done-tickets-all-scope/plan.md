# Plan: done-tickets-all-scope

## Files

- `lib/e2e-tickets-core.mjs` `ticketFigure`: `done = scope.length`; numerator and `automatedKeys` unchanged.
- `public/index.html` `ticketsCard`: sub line text (D4).
- Tests: `scripts/e2e-tickets-core.test.mjs`, `scripts/ticket-functions.test.mjs`, `scripts/ma-instant-paint.test.mjs`,
  `tests/visual/tabs.visual.spec.cjs`.

## Choices weighed

- Change the scope filter instead: rejected, the filters already hold the Done tickets the owner counts (814 / 63).
- New payload field: not needed (D5); `done` keeps its role as the shown denominator.

## Risks

- The shown percent drops (OLS ~11.8%, Pyrite ~31.7% on 5 Dec 2026): this is the true figure the owner asked for.
- No new dependency, no cost; filter writes (W7) unchanged.
