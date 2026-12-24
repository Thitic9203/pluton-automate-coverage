// Read-only MCP server for the Pyrite automate numbers. Spec: docs/sdd/qase-mcp (R1-R9).
// One tool, `pyrite_qase_pages`: it answers a batch of the Qase list pages that public/ma-progress-core.mjs asks for, cut down to the
// fields that module reads. The caller runs that module, so its numbers are the dashboard's numbers (R5).
export const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']
export const TOOL = 'pyrite_qase_pages'
export const MAX_PATHS = 20 // R4: Cloudflare Free allows 50 subrequests per request
export const MANUAL = '/manual-cases'
const FIELDS = new Set([4, 57, 97]) // case type, isE2E, Automation Status
const PATH = /^\/(case|run|result|suite)\/Pyrite\?[A-Za-z0-9_=&%:.+-]{1,200}$/ // R3
const PARAMS = new Set(['limit', 'offset', 'run', 'from_end_time', 'status', 'include', 'search'])

export function allowedPath(p) {
  if (p === MANUAL) return true
  if (typeof p !== 'string' || !PATH.test(p)) return false
  return [...new URLSearchParams(p.slice(p.indexOf('?') + 1)).keys()].every(k => PARAMS.has(k))
}

const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]))
// the module leaves out a Manual case only when its description has this line (automate-yes-only R4), so the line alone is kept
const manualLine = c => /^Manual \([^)]*\):\s*.+$/m.exec(String(c.description || ''))
const SLIM = {
  case: c => ({ ...pick(c, ['id', 'suite_id', 'automation']), ...(manualLine(c) ? { description: manualLine(c)[0] } : {}), custom_fields: (c.custom_fields || []).filter(f => FIELDS.has(Number(f.id))).map(f => pick(f, ['id', 'value'])) }),
  result: r => pick(r, ['case_id', 'run_id', 'status', 'end_time']),
  run: r => ({ ...pick(r, ['id', 'status', 'start_time', 'end_time']), title: r.title, ...(r.stats ? { stats: { statuses: r.stats.statuses } } : {}) }),
  suite: s => pick(s, ['id', 'parent_id', 'title']),
}

/** R6: a Qase list answer with only the fields the counting module reads. */
export function slimPage(path, body) {
  if (path === MANUAL) return body
  const res = body && body.result
  if (!body || body.status === false || !res || !Array.isArray(res.entities)) throw new Error('unexpected Qase answer')
  return { status: true, result: { ...pick(res, ['total', 'filtered', 'count']), entities: res.entities.map(SLIM[path.split('/')[1]]) } }
}

const tool = {
  name: TOOL,
  title: 'Pyrite automate data from Qase',
  description: 'Reads up to 20 list pages of the Qase project Pyrite (cases, runs, results, suites) with only the fields needed to count automation progress. Read only.',
  inputSchema: {
    type: 'object', additionalProperties: false, required: ['paths'],
    properties: { paths: { type: 'array', minItems: 1, maxItems: MAX_PATHS, items: { type: 'string' }, description: 'Qase list paths such as /case/Pyrite?limit=100&offset=0, or /manual-cases' } },
  },
  annotations: { title: 'Pyrite automate data from Qase', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}

const ok = (id, result) => ({ jsonrpc: '2.0', id, result })
const err = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } })
const failed = (id, text) => ok(id, { content: [{ type: 'text', text }], isError: true })

/** One JSON-RPC message in, one answer out; null for a notification. `getPage(path)` resolves to the parsed answer or throws {status}. */
export async function handleMessage(msg, { getPage }) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return err(msg && msg.id, -32600, 'Invalid Request')
  if (msg.id === undefined) return null
  const { id, method, params = {} } = msg
  if (method === 'initialize') return ok(id, { protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'pluton-automate-coverage', version: '1.0.0' } })
  if (method === 'ping') return ok(id, {})
  if (method === 'tools/list') return ok(id, { tools: [tool] })
  if (method !== 'tools/call') return err(id, -32601, 'Method not found')
  if (params.name !== TOOL) return err(id, -32602, 'Unknown tool')
  const paths = params.arguments && params.arguments.paths
  if (!Array.isArray(paths) || !paths.length || paths.length > MAX_PATHS) return err(id, -32602, `paths: 1 to ${MAX_PATHS} items`)
  if (!paths.every(allowedPath)) return err(id, -32602, 'paths: only list pages of project Pyrite')
  const pages = await Promise.all(paths.map(async p => { // R7: one failed page never fails the others
    try { return { path: p, body: slimPage(p, await getPage(p)) } } catch (e) { return { path: p, error: Number(e.status) || 502, ...(e.retryAfter ? { retryAfter: String(e.retryAfter) } : {}) } }
  }))
  if (pages.every(p => p.error)) return failed(id, `Qase did not answer (${pages[0].error})`)
  return ok(id, { content: [{ type: 'text', text: JSON.stringify({ pages }) }] })
}
