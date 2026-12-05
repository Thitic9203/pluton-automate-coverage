// Tests for functions/api/ols-tickets.js and functions/api/pyrite-tickets.js — spec docs/sdd/e2e-only R14–R18.
// Run: node --test scripts/*.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { onRequest as olsTickets } from '../functions/api/ols-tickets.js'
import { onRequest as pyriteTickets } from '../functions/api/pyrite-tickets.js'

// Cloudflare edge cache stub: empty unless a test fills it
function stubCaches(t) {
  const store = new Map()
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'caches'), prev = globalThis.caches
  globalThis.caches = { default: { match: async k => store.get(k.url), put: async (k, r) => { store.set(k.url, r) } } }
  t.after(() => { if (had) globalThis.caches = prev; else delete globalThis.caches })
  return store
}
const ctx = (url, env, method = 'GET') => {
  const waits = []
  return { request: new Request(url, { method }), env, waitUntil: p => waits.push(p), waits }
}
const qasePage = (cases, u) => {
  const offset = Number(u.searchParams.get('offset')), limit = Number(u.searchParams.get('limit'))
  return { status: true, result: { total: cases.length, filtered: cases.length, entities: cases.slice(offset, offset + limit) } }
}
const kase = (id, tag, e2e, f97 = false) => ({ id, tags: [{ title: tag }], custom_fields: [...(e2e ? [{ id: 57, value: e2e }] : []), ...(f97 ? [{ id: 97, value: '2' }] : [])] })

test('R16: /api/ols-tickets = Jira filter 23931 x Qase OLS tags; automate-all-wording W6: any linked case counts, automated = field 97, any isE2E; filter 23932 = numerator, E2E dropped from its name', async t => {
  stubCaches(t)
  const cases = [kase(1, 'OLS-1', '1', true), kase(2, 'OLS-2', '1'), kase(3, 'OLS-3', '2', true), kase(4, 'OLS-4', null), kase(5, 'OLS-9', '1', true)]
  const calls = [], puts = []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET' })
    const u = new URL(url)
    if (u.pathname.endsWith('/filter/23932')) {
      if (init.method === 'PUT') { puts.push(JSON.parse(init.body)); return new Response('{}') }
      return new Response(JSON.stringify({ name: 'OLS Automate · Done tickets with an automated E2E case', jql: 'old' }))
    }
    if (u.host === 'skilllane.atlassian.net') return new Response(JSON.stringify({ issues: ['OLS-1', 'OLS-2', 'OLS-3', 'OLS-4', 'OLS-5'].map(key => ({ key })) }))
    if (u.host === 'api.qase.io') { assert.equal(init.headers.Token, 'qtok'); return new Response(JSON.stringify(qasePage(cases, u))) }
    throw new Error('unexpected ' + url)
  })
  const res = await olsTickets(ctx('https://x.dev/api/ols-tickets', { JIRA_BASIC: 'a:b', QASE_API_TOKEN: 'qtok' }))
  assert.equal(res.status, 200)
  const b = await res.json()
  assert.deepEqual([b.done, b.withAutomatedCase, b.percent, b.unclassified, b.doneInScope], [5, 2, 40, 0, 5]) // done-tickets-all-scope D1
  assert.deepEqual(b.filters, { automated: 23932, all: 23931 })
  assert.equal(typeof b.measuredAt, 'string')
  assert.equal(JSON.stringify(b).includes('OLS-'), false) // counts only, no ticket key
  assert.deepEqual(puts, [{ name: 'OLS Automate · Done tickets with an automated case', jql: 'filter = 23931 AND issuekey in (OLS-1, OLS-3)' }])
  assert.ok(calls.filter(c => c.method === 'PUT').every(c => c.url.endsWith('/filter/23932')), 'writes only filter 23932')
  assert.ok(calls.some(c => c.url.includes('/case/OLS?')))
})

test('R17: /api/ols-tickets fails closed (502, no number) when a Qase page fails; 500 without secrets; 405 for POST', async t => {
  stubCaches(t)
  t.mock.method(globalThis, 'fetch', async url => new URL(url).host === 'api.qase.io' ? new Response('', { status: 429 }) : new Response(JSON.stringify({ issues: [{ key: 'OLS-1' }] })))
  const res = await olsTickets(ctx('https://x.dev/api/ols-tickets', { JIRA_BASIC: 'a:b', QASE_API_TOKEN: 'q' }))
  assert.equal(res.status, 502)
  const b = await res.json()
  assert.match(b.errorMessage, /Qase OLS cases HTTP 429/)
  assert.equal(b.done, undefined)
  assert.equal((await olsTickets(ctx('https://x.dev/api/ols-tickets', { JIRA_BASIC: 'a:b' }))).status, 500)
  const post = await olsTickets(ctx('https://x.dev/api/ols-tickets', {}, 'POST'))
  assert.equal(post.status, 405)
  assert.equal(post.headers.get('Allow'), 'GET, HEAD')
})

test('R16: /api/ols-tickets serves the 5-min edge-cached body without calling upstream', async t => {
  const store = stubCaches(t)
  store.set('https://x.dev/api/ols-tickets', new Response('{"cached":1}'))
  const f = t.mock.method(globalThis, 'fetch', async () => { throw new Error('no upstream call expected') })
  const res = await olsTickets(ctx('https://x.dev/api/ols-tickets', { JIRA_BASIC: 'a:b', QASE_API_TOKEN: 'q' }))
  assert.equal(await res.text(), '{"cached":1}')
  assert.equal(f.mock.callCount(), 0)
})

function tarGz(files) {
  const dir = mkdtempSync(join(tmpdir(), 'pyr-fn-'))
  const root = join(dir, 'Thitic9203-pyrite-qa-e2e-abc1234')
  for (const [name, body] of Object.entries(files)) { mkdirSync(join(root, name, '..'), { recursive: true }); writeFileSync(join(root, name), body) }
  return gzipSync(execFileSync('tar', ['-c', '--format=pax', '-C', dir, 'Thitic9203-pyrite-qa-e2e-abc1234']))
}

test('W6, W7: /api/pyrite-tickets counts Done tickets with any linked case (NCBS alias), automated = field 97, any isE2E; filter 24026 = numerator', async t => {
  stubCaches(t)
  const spec = 'test(`PYRITE-11 — ${tc(\'PYRITE-11\').title}`, { annotation: { type: \'tickets\', description: \'PYR-1, PYR-3\' } }, async () => {})\n' +
    'test(`PYRITE-31 — x`, { annotation: { type: \'tickets\', description: \'PYR-3\' } }, async () => {})\n'
  const tgz = tarGz({ 'tests/a.spec.ts': spec })
  // PYR-1: Yes automated; PYR-2: Yes via NCBS tag, not automated; PYR-3: No automated -> counts; PYR-4: unclassified, not automated -> counts
  const cases = [kase(11, 'PYR-1', '1', true), kase(21, 'NCBS-2', '1'), kase(31, 'PYR-3', '2', true), kase(41, 'PYR-4', null)]
  const puts = []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const u = new URL(url)
    if (u.host === 'api.github.com') throw new Error('W6: the tarball is no longer read')
    if (u.host === 'api.qase.io') return new Response(JSON.stringify(qasePage(cases, u)))
    if (u.pathname.endsWith('/search/jql')) return new Response(JSON.stringify({ issues: ['PYR-1', 'PYR-2', 'PYR-3', 'PYR-4'].map(key => ({ key })) }))
    if (u.pathname.endsWith('/filter/24026')) {
      if (init.method === 'PUT') { puts.push(JSON.parse(init.body)); return new Response('{}') }
      return new Response(JSON.stringify({ name: 'Pyrite Automate · Done tickets with an automated case', jql: 'old' }))
    }
    throw new Error('unexpected ' + url)
  })
  const res = await pyriteTickets(ctx('https://x.dev/api/pyrite-tickets', { JIRA_BASIC: 'a:b', GITHUB_TOKEN: 'g', QASE_API_TOKEN: 'q' }))
  assert.equal(res.status, 200)
  const b = await res.json()
  assert.deepEqual([b.done, b.withAutomatedCase, b.percent, b.unclassified, b.doneInScope], [4, 2, 50, 0, 4])
  assert.deepEqual(b.filters, { automated: 24026, all: 24025 })
  assert.equal(puts.length, 1)
  assert.equal(puts[0].jql, 'filter = 24025 AND issuekey in (PYR-1, PYR-3)')
})

test('R17: /api/pyrite-tickets fails closed without QASE_API_TOKEN or when Qase fails', async t => {
  stubCaches(t)
  t.mock.method(globalThis, 'fetch', async url => {
    const u = new URL(url)
    if (u.host === 'api.qase.io') return new Response('', { status: 500 })
    if (u.host === 'api.github.com') return new Response(tarGz({ 'tests/a.spec.ts': '' }))
    return new Response(JSON.stringify({ issues: [] }))
  })
  const none = await pyriteTickets(ctx('https://x.dev/api/pyrite-tickets', { JIRA_BASIC: 'a:b', GITHUB_TOKEN: 'g' }))
  assert.equal(none.status, 500)
  assert.match((await none.json()).errorMessage, /QASE_API_TOKEN/)
  const bad = await pyriteTickets(ctx('https://x.dev/api/pyrite-tickets', { JIRA_BASIC: 'a:b', GITHUB_TOKEN: 'g', QASE_API_TOKEN: 'q' }))
  assert.equal(bad.status, 502)
  assert.match((await bad.json()).errorMessage, /Qase Pyrite cases HTTP 500/)
})
