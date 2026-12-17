# Plan

- `public/index.html` `paintLive`: wrap the title row and the Automate overview in `.ols-top-main`; put `${extra}` (the ticket card, OLS and
  Pyrite only) in `.ols-top-side` beside it inside a `.ols-top` grid (`minmax(0,1fr) minmax(0,26rem)`, one column at max-width 1024px);
  delete the Case progress card and the `.ols-row` wrapper (and its CSS, only used there). MICA has `extra = ''`, so it gets one column.
- No data, API or Function change. Risk: a script reading the removed legend text; grep shows none (tests and board gen use the Qase code).
