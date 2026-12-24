// docs/sdd/qase-mcp R1-R9
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleMessage, allowedPath, slimPage, TOOL, MAX_PATHS, MANUAL } from '../lib/qase-mcp-core.mjs'
import { onRequest } from '../functions/api/mcp.js'
import { buildPyriteOverview } from '../public/ma-progress-core.mjs'

const call = (method, params, id = 1) => ({ jsonrpc: '2.0', id, method, params })
const none = { getPage: async () => { throw new Error('no call expected') } }
const cases = Array.from({ length: 130 }, (_, i) => ({ id: i + 1, title: 't' + i, suite_id: 1, automation: 0, description: i % 26 === 0 ? 'private note\nManual (visual): needs a person to look' : 'private note', steps: [1], custom_fields: [{ id: 97, value: i % 2 ? '2' : '1' }, { id: 57, value: i % 3 ? '2' : '1' }, { id: 4, value: String(1 + i % 4) }, { id: 9, value: 'secret' }] }))
const results = cases.filter(c => c.id % 2 === 0).map(c => ({ hash: 'h' + c.id, case_id: c.id, run_id: 7, status: c.id % 10 ? 'passed' : 'failed', end_time: '2026-12-24T01:00:00+07:00', comment: 'who did it' }))
const runs = [{ id: 7, title: 'Latest Automation Testing', status: 1, start_time: '2026-12-24T00:00:00+07:00', end_time: '2026-12-24T01:00:00+07:00', user_id: 5, stats: { statuses: { passed: 52, failed: 13 }, total: 65 } }]
const DATA = { case: cases, result: results, run: runs, suite: [{ id: 1, title: 'S', parent_id: null }] }
const raw = async p => { const u = new URL('http://q' + p), k = u.pathname.split('/')[1], o = +(u.searchParams.get('offset') || 0), n = +(u.searchParams.get('limit') || 100), L = DATA[k]; return { status: true, result: { total: L.length, filtered: L.length, count: Math.min(n, L.length - o), entities: L.slice(o, o + n) } } }

test('R1 initialize, ping, tools/list and a notification', async () => {
  assert.equal((await handleMessage(call('initialize', { protocolVersion: '2025-03-26' }), none)).result.protocolVersion, '2025-03-26')
  assert.equal((await handleMessage(call('initialize', { protocolVersion: '1999-01-01' }), none)).result.protocolVersion, '2025-06-18')
  assert.deepEqual((await handleMessage(call('ping'), none)).result, {})
  const { tools } = (await handleMessage(call('tools/list'), none)).result
  assert.deepEqual(tools.map(t => t.name), [TOOL]); assert.equal(tools[0].annotations.readOnlyHint, true)
  assert.equal(await handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }, none), null)
  assert.equal((await handleMessage(call('resources/list'), none)).error.code, -32601)
  assert.equal((await handleMessage([], none)).error.code, -32600)
})

test('R3 only list pages of project Pyrite are read', async () => {
  for (const p of ['/case/Pyrite?limit=100&offset=0', '/result/Pyrite?from_end_time=2026-12-24%2001%3A00%3A00&limit=100&offset=0', MANUAL]) assert.ok(allowedPath(p), p)
  for (const p of ['/case/OLS?limit=1', '/case/Pyrite/12', '/case/Pyrite?limit=1/../../user', '/user?limit=1', 'https://x/case/Pyrite?a=1', '/case/Pyrite?token=1', '/case/Pyrite?limit=1#x', null, 5]) assert.ok(!allowedPath(p), String(p))
  assert.equal((await handleMessage(call('tools/call', { name: TOOL, arguments: { paths: ['/case/OLS?limit=1'] } }), none)).error.code, -32602)
})

test('R4 the batch size is bounded', async () => {
  for (const paths of [[], Array(MAX_PATHS + 1).fill('/case/Pyrite?limit=1'), 'x', undefined]) assert.equal((await handleMessage(call('tools/call', { name: TOOL, arguments: { paths } }), none)).error.code, -32602)
})

test('R6 no title, description, comment or person leaves the server', async () => {
  const text = JSON.stringify([slimPage('/case/Pyrite?limit=1', await raw('/case/Pyrite?limit=100')), slimPage('/result/Pyrite?limit=1', await raw('/result/Pyrite?limit=100')), slimPage('/run/Pyrite?limit=1', await raw('/run/Pyrite?limit=100'))])
  assert.doesNotMatch(text, /private note|steps|comment|user_id|secret|hash|"t1"/); assert.match(text, /Manual \(visual\): needs/)
})

test('R5 the module counts the same from the slim pages as from Qase itself', async () => {
  const viaTool = async p => { const a = await handleMessage(call('tools/call', { name: TOOL, arguments: { paths: [p] } }), { getPage: raw }); return JSON.parse(a.result.content[0].text).pages[0].body }
  const now = new Date('2026-12-24T05:00:00Z')
  const strip = d => ({ ...d, manualCases: undefined })
  const a = strip(await buildPyriteOverview({ fetchJson: raw, now, manualIds: new Map() })), b = strip(await buildPyriteOverview({ fetchJson: viaTool, now, manualIds: new Map() }))
  assert.deepEqual(b, a); assert.equal(b.manualExcluded, 5); assert.equal(b.e2e.six.all.automated, 65); assert.equal(b.cases.total, 125); assert.equal(b.cases.passed, 52)
})

test('R7 one failed page is reported and the rest still answer', async () => {
  const getPage = async p => { if (/offset=100/.test(p)) throw Object.assign(new Error('x'), { status: 429, retryAfter: '3' }); return raw(p) }
  const a = await handleMessage(call('tools/call', { name: TOOL, arguments: { paths: ['/case/Pyrite?limit=100&offset=0', '/case/Pyrite?limit=100&offset=100'] } }), { getPage })
  const { pages } = JSON.parse(a.result.content[0].text)
  assert.equal(pages[0].body.result.entities.length, 100); assert.deepEqual(pages[1], { path: '/case/Pyrite?limit=100&offset=100', error: 429, retryAfter: '3' })
  assert.equal((await handleMessage(call('tools/call', { name: TOOL, arguments: { paths: ['/case/Pyrite?limit=1'] } }), { getPage: async () => { throw new Error('down') } })).result.isError, true)
})

test('R2, R8 the endpoint: POST only, bounded body, token never in an answer', async () => {
  const env = { QASE_API_TOKEN: 'tok-123' }, ctx = (method, body) => ({ env, waitUntil() {}, request: new Request('https://d.test/api/mcp', { method, ...(body === undefined ? {} : { body }) }) })
  assert.equal((await onRequest(ctx('GET'))).status, 405); assert.equal((await onRequest(ctx('OPTIONS'))).status, 204)
  assert.equal((await onRequest(ctx('POST', '{'))).status, 400); assert.equal((await onRequest(ctx('POST', 'x'.repeat(20000)))).status, 413)
  assert.equal((await onRequest(ctx('POST', JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })))).status, 202)
  const real = globalThis.fetch, seen = []
  globalThis.fetch = async (u, o) => { seen.push([u, o.method, o.headers.Token]); return new Response(JSON.stringify(await raw(String(u).replace('https://api.qase.io/v1', '')))) }
  try {
    const r = await onRequest(ctx('POST', JSON.stringify(call('tools/call', { name: TOOL, arguments: { paths: ['/run/Pyrite?limit=100&offset=0'] } })))), t = await r.text()
    assert.equal(r.status, 200); assert.doesNotMatch(t, /tok-123/); assert.deepEqual(seen, [['https://api.qase.io/v1/run/Pyrite?limit=100&offset=0', undefined, 'tok-123']])
  } finally { globalThis.fetch = real }
  assert.equal((await onRequest({ env: {}, request: new Request('https://d.test/api/mcp', { method: 'POST', body: '{}' }) })).status, 500)
})
