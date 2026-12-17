# Tasks

| # | Task | Rules | Test first | Done when |
|---|------|-------|------------|-----------|
| T1 | Remove the Case progress card from the shared tab template | R1 | source test: no `<h3>Case progress</h3>`, no `ols-legend` in `paintLive` | unit pass |
| T2 | Two-column top: title + overview left, Done-tickets card right; stack at 1024 px | R2, R3, R4 | source test: `.ols-top` grid CSS, `${extra}` inside `.ols-top-side`, media rule | unit pass; 1440 / 900 / 390 visual check |
