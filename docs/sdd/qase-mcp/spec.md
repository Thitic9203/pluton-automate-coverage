# Spec: read-only connector for the Pyrite automate numbers (qase-mcp)

> **Retired 24 Dec 2026** (owner: "แก้มา ทางเชื่อม Qase แบบเดิม"). A custom connector needs an organization Owner, so the Pyrite dashboard
> reads its Automate numbers from one Jira ticket instead (pluton-ai-agent `docs/sdd/qase-jira-numbers`). `functions/api/mcp.js`,
> `lib/qase-mcp-core.mjs` and their test are removed; `POST /api/mcp` no longer answers. This file is kept as history.

Source: owner 24 Dec 2026: "Automate จาก Qase อัปเดตทุก 5 นาที กับตอนรีเฟชหน้าไง" (the claude.ai page "Pyrite progress"), then the
popup answer "ทำ connector ให้ (แนะนำ)": an endpoint in this repository, deployed to production, added once in claude.ai.

A claude.ai page cannot call other hosts. It can call the viewer's connectors, so this repository serves one.

## Measured 24 Dec 2026

- One full count reads 66 pages (21 case, 41 result, 2 run, 1 suite, the manual list): 6.3 MB from Qase, 633 KB in the slim form of R6.
- Cloudflare Free allows 50 subrequests in one request, so one request cannot do a full count.

## Rules

- **R1** `POST /api/mcp` must speak MCP over Streamable HTTP, stateless, with JSON answers: `initialize`, `ping`, `tools/list`, `tools/call`;
  a notification gets 202; any other method gets JSON-RPC -32601.
- **R2** GET must get 405. A body over 16 KB must get 413 before it is parsed.
- **R3** The only tool, `pyrite_qase_pages`, must read only list pages of `case`, `run`, `result` and `suite` of project Pyrite, and
  `/manual-cases`. Every other path or query name must be refused before any call to Qase.
- **R4** One call must take 1 to 20 paths.
- **R5** `public/ma-progress-core.mjs` run on the answers must give the same numbers as on Qase's own answers. The counting rules stay in that
  module; the endpoint must not count.
- **R6** An answer must carry only the fields that module reads. Case titles, steps, comments, authors and other custom fields must not leave.
  Of a case description only its `Manual (…): …` line may leave, because automate-yes-only R4 needs it.
- **R7** One failed page must be reported with its status (and Retry-After) and must not fail the others. When every page fails, the call is an error.
- **R8** The endpoint must only read. The Qase token must stay in the Pages secret and never appear in an answer.
- **R9** No new cost: Cloudflare Free, no new secret, no Claude quota.

The endpoint has no sign-in, like `/api/qase`, and gives out less than that proxy already does.

## Done when

- `node --test scripts/*.test.mjs` is green, with one test per rule.
- On production `tools/list` answers, and the module run through the endpoint gives the same numbers as through `/api/qase`.
