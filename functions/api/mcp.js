// Streamable HTTP MCP endpoint, stateless, JSON answers. Spec: docs/sdd/qase-mcp (R1, R2, R8). The Qase token stays in the Pages secret.
import { handleMessage, MANUAL } from '../../lib/qase-mcp-core.mjs'
import { onRequest as manualCases } from './manual-cases.js'

const MAX_BODY = 16 * 1024
const HEAD = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...HEAD, ...extra } })
const fail = (r, what) => Object.assign(new Error(`${what} HTTP ${r.status}`), { status: r.status, retryAfter: r.headers.get('Retry-After') })

export async function onRequest(context) {
  const { request, env } = context
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...HEAD, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Protocol-Version, Mcp-Session-Id' } })
  if (request.method !== 'POST') return json(405, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Use POST' } }, { Allow: 'POST, OPTIONS' })
  if (!env.QASE_API_TOKEN) return json(500, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Not configured: QASE_API_TOKEN' } })
  const text = await request.text()
  if (text.length > MAX_BODY) return json(413, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } })
  let msg
  try { msg = JSON.parse(text) } catch { return json(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) }
  const getPage = async path => {
    if (path === MANUAL) {
      const r = await manualCases({ ...context, env, waitUntil: p => context.waitUntil(p), request: new Request(new URL('/api/manual-cases', request.url)) })
      if (!r.ok) throw fail(r, 'manual list')
      return r.json()
    }
    const r = await fetch('https://api.qase.io/v1' + path, { cf: { cacheTtl: 60, cacheEverything: true }, headers: { Token: env.QASE_API_TOKEN, Accept: 'application/json' } })
    if (!r.ok) throw fail(r, 'Qase')
    return r.json()
  }
  const answer = await handleMessage(msg, { getPage })
  return answer ? json(200, answer) : new Response(null, { status: 202, headers: HEAD })
}
