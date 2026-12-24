# Plan: qase-mcp

- `lib/qase-mcp-core.mjs` (new): JSON-RPC handling, the path allowlist and the slim form. Pure, with `getPage` passed in.
- `functions/api/mcp.js` (new): HTTP side; reads Qase with the same 60 s edge cache as `/api/qase`, and calls the existing manual-cases function.
- `scripts/qase-mcp-core.test.mjs` (new): R1-R8.
- No library: the four MCP methods are small, and the repository has no bundled dependency today.

Weighed: counting on the server (over the 50-subrequest limit, or a cache to maintain); a general Qase proxy tool (gives out more than needed).

What can break: nothing existing is edited. If a later change of `ma-progress-core.mjs` reads a new field, R6 drops it and the counts could
differ. The R5 test runs that module itself, so a new field goes into its fixture and into the slim form together.
