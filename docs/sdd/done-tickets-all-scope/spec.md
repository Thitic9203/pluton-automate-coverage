# Done-ticket card counts every Done ticket in scope (done-tickets-all-scope)

Owner 5 Dec 2026: "ฟิลเตอร์ผิดนะ done tickets มี 814 แต่ในบอร์ดแสดง ร้อยกว่าใบ ... ตรวจสอบฟิลเตอร์และการแสดงผลมาให้ถูก ทั้งบน OLS, Pyrite เลย".

## Problem

`ticketFigure` (lib/e2e-tickets-core.mjs) used as denominator only the Done in-scope tickets that have at least one linked
Qase case (automate-all-wording W6). Live 5 Dec 2026: OLS showed 96 of 131 while filter 23931 holds 814 Done tickets;
Pyrite showed 20 of 25 while filter 24025 holds 63. Done tickets with no linked case were dropped from the card.

## Rules

- D1. The card denominator must be every Done ticket of the card's scope filter (OLS 23931, Pyrite 24025), counted once.
  Source: owner 5 Dec 2026 above. Replaces the automate-all-wording W6 denominator.
- D2. The numerator must stay the Done tickets with at least one automated linked case, any isE2E value (W6 numerator),
  and filter 23932 / 24026 must hold exactly those keys (W7 unchanged).
- D3. A Done ticket with no linked case counts in the denominator as not automated.
- D4. The card shows `<numerator> of <every Done ticket> tickets` and its percent; the sub line says every Done ticket in
  the Jira scope counts and a ticket without an automated linked case counts as not automated.
- D5. The payload shape is unchanged (`done` = D1 denominator, `doneInScope` = the same scope size), so cached pages still
  pass the shape check.

## Done when

- Unit test: a Done key with no linked case is in `done` and lowers `percent`.
- Page text matches D4 (instant-paint and visual tests).
- Live /api/ols-tickets and /api/pyrite-tickets give `done` equal to the scope filter count (814 and 63 on 5 Dec 2026).
