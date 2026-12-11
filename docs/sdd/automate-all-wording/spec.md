# Spec: automate-all-wording

> Superseded in part (5 Dec 2026): the W6 denominator is every Done ticket of the scope filter, not only those with a linked case — see docs/sdd/done-tickets-all-scope (D1–D5).

Owner 4 Dec 2026 (chat, screenshot of the OLS tab with four places circled):
"ทุกจุดที่เคยเป็นคำว่า E2E เช่นที่เราวง ต้องปรับ คำและ logic ฟิลเตอร์มาใหม่ เพราะไม่ใช่สโคปแค่ e2e แล้ว มันคือ automate ทุกเคส
ว่าจะ e2e หรือไม่ e2e ก็ตาม · ทุกจุดในบอร์ดอย่าสื่อความผิด", then "ทุกแทปเลยนะ แก้มา" and
"ต่างหน่อยตรงที่ tab mica จะไม่มีส่วนของ filter jira".

Background: pluton-ai-agent `every-case-automate` (every case is automated except duplicates) and
`latest-run-all-automated-cases` (the Latest run holds every field-97 Automated case, isE2E Yes or No).
isE2E (Qase field 57) is now only a layer label; it never decides what is automated, run or counted.

## Scope

Pages site `pluton-automate-coverage`: tabs MICA, OLS, Pyrite (`public/index.html`, `public/ma-progress-core.mjs`,
`lib/e2e-tickets-core.mjs`, `functions/api/ols-tickets.js`, `functions/api/pyrite-tickets.js`).
Out of this repo (own PRs, listed in plan.md): the Qase run title in `ols-qa-automate` / `pyrite-qa-automate`, and the
OLS Jira filter 23932 publisher (`ols-tickets-publish` in `ols-qa-automate`).

## Rules

- **W1** No heading, link text, card label or note on any tab may say or imply that automation, the Latest run, the
  status numbers or the ticket figure are limited to E2E cases. Source: owner words above.
- **W2** Words that name the isE2E split itself stay allowed only where they label that split (the "เคส E2E / เคสย่อย"
  rows of the overview card and the isE2E card), never as the scope of a total. Source: W1, every-case-automate R1.
- **W3** The overview card title is `Automate · <project>` (was `Automate E2E · <project>`). Source: circled title.
- **W4** The Latest run link text and the run line read `Latest Automation Testing`. The site finds the run by the new
  title, and also by the legacy title `Latest E2E Automation Testing` until no project has a run with that title;
  among both titles the newest completed run wins (same K1-K3 order as before). Source: circled link + run line.
- **W5** The isE2E card is retitled so it no longer reads as a selection rule for automation:
  heading `ประเภทเคส (isE2E)`, first bullet states that every case is automated whether isE2E is Yes or No and isE2E
  only labels the case type. The Yes / No definitions and the "who classifies" bullet stay.
- **W6** Ticket figure (OLS and Pyrite cards): heading `Done tickets with an automated case`.
  Denominator = Done in-scope keys that have at least one linked Qase case of any isE2E value (Yes, No or unclassified).
  Numerator = those keys with at least one automated linked case (OLS: field 97 Automated; Pyrite: field 97 Automated,
  the same reader as the tab, replacing the test-title read). The unclassified exclusion note is removed.
  The sub line says it counts Done tickets with at least one linked case, any case type. Source: circled card,
  "logic ฟิลเตอร์มาใหม่".
- **W7** The "tickets with an automated case" filter of each card holds exactly the card's numerator keys (inside its
  scope filter), and its name never says E2E: Pyrite 24026 and OLS 23932 are both rewritten by the card's Function
  (`syncAutomatedFilter`), which writes only when the JQL or the name differs and fails closed on any error.
  OLS 23931 (scope) stays owned by `ols-tickets-publish`, which no longer writes 23932 (ols-qa-automate#441), so each
  filter has one writer. Source: owner 4 Dec 2026 "แก้ filter jira มาด้วย" (amended after the first draft linked 23932
  unchanged); e2e-only R15/R16.
- **W8** MICA tab: no Jira filter / ticket card (owner). It gets the same wording rules W1-W5 for whatever sections it
  shows. Source: owner "ต่างหน่อยตรงที่ tab mica จะไม่มีส่วนของ filter jira".
- **W9** Edge cases: a run with neither title -> "ยังไม่มี Latest run" (K4 unchanged); a failed read -> no number (R17
  unchanged); an unknown isE2E value still throws (the split rows need it).

## Done when

- `git grep -n -i 'e2e'` over the rendered strings of `public/index.html` shows only W2 split labels and code identifiers.
- Unit tests for W4 (both titles, newest completed wins) and W6 (No-only ticket counted; unclassified-only ticket counted)
  fail first, then pass.
- Visual + axe pass at 1280 / 900 / 430 in light and dark; contrast unchanged.
- Production site shows the new wording on MICA, OLS and Pyrite, read back with the built-in browser.
