// pluton-ai-agent docs/sdd/every-case-automate R20a (c), T23: Manual-case section + /api/manual-cases.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { manualCasesSection, manualCasesValid, manualCasesUnavailable } from '../public/manual-cases-core.mjs'
import { onRequest } from '../functions/api/manual-cases.js'

const fixture = {
  generatedAt: '2026-12-06T09:18:40.173Z', source: 'skip-line-audit ols@4b8311d5 pyrite@47c2e775',
  cases: [
    { project: 'OLS', caseId: 101, title: 'Scan <QR> & pay', reason: 'QR "camera" only', file: 'a.spec.ts', line: 3 },
    { project: 'PYR', caseId: 202, title: 'Upload PDF', reason: 'native file dialog' },
    { project: 'OLS', caseId: 103, title: 'Third', reason: 'r' },
  ],
}

test('R20a(c): section is a collapsed <details> with one row per case', () => {
  const html = manualCasesSection(fixture, 'OLS')
  assert.match(html, /^<details class="chart-card mc-card"/)
  assert.ok(!/<details[^>]*\sopen/.test(html), 'collapsed by default')
  assert.equal((html.match(/<tr>/g) || []).length, 3) // OLS rows only: 1 header + 2 body
})
test('R20a(c): body rows = 2 for two OLS cases (header excluded)', () => {
  const html = manualCasesSection({ ...fixture, cases: fixture.cases.slice(0, 2) }, undefined)
  assert.equal((html.match(/<tbody>.*<\/tbody>/)[0].match(/<tr>/g) || []).length, 2)
  assert.match(html, /<b class="mc-count">2<\/b>/)
  assert.match(html, /OLS-101/); assert.match(html, /PYR-202/)
})
test('R20a(c): cells are escaped', () => {
  const html = manualCasesSection(fixture, 'OLS')
  assert.ok(html.includes('Scan &lt;QR&gt; &amp; pay') && html.includes('QR &quot;camera&quot; only'))
  assert.ok(!html.includes('<QR>'))
})
test('R20a(c): empty list still renders with 0 and the generatedAt/source line', () => {
  const html = manualCasesSection({ generatedAt: fixture.generatedAt, source: fixture.source, cases: [] }, 'PYR', s => 'T:' + s)
  assert.match(html, /<b class="mc-count">0<\/b>/)
  assert.match(html, /ไม่มีเคส Manual/)
  assert.ok(html.includes('T:2026-12-06T09:18:40.173Z') && html.includes('skip-line-audit ols@4b8311d5 pyrite@47c2e775'))
  assert.ok(!html.includes('<table'))
})
test('shape check', () => {
  assert.ok(manualCasesValid(fixture) && !manualCasesValid({ generatedAt: 'x', source: 's', cases: [{ title: 1 }] }) && !manualCasesValid(null))
  assert.match(manualCasesUnavailable('HTTP 502 <x>'), /&lt;x&gt;/)
})

const stubCaches = t => {
  const had = 'caches' in globalThis, prev = globalThis.caches
  globalThis.caches = { default: { match: async () => undefined, put: async () => {} } }
  t.after(() => { if (had) globalThis.caches = prev; else delete globalThis.caches })
}
const ctx = (env, method = 'GET') => ({ request: new Request('https://x.test/api/manual-cases', { method }), env, waitUntil() {} })
test('function: no token = 500, bad method = 405, upstream error = 502, ok = file body', async t => {
  stubCaches(t)
  assert.equal((await onRequest(ctx({}))).status, 500)
  assert.equal((await onRequest(ctx({ GITHUB_TOKEN: 't' }, 'POST'))).status, 405)
  t.mock.method(globalThis, 'fetch', async () => new Response('nope', { status: 404 }))
  assert.equal((await onRequest(ctx({ GITHUB_TOKEN: 't' }))).status, 502)
  t.mock.method(globalThis, 'fetch', async (u, init) => { assert.match(String(u), /pluton-ai-agent\/contents\/docs\/automate\/manual-cases\.json\?ref=main$/); assert.equal(init.headers.Authorization, 'Bearer t'); return new Response(JSON.stringify(fixture)) })
  const r = await onRequest(ctx({ GITHUB_TOKEN: 't' }))
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), fixture)
  t.mock.method(globalThis, 'fetch', async () => new Response('{"cases":1}'))
  assert.equal((await onRequest(ctx({ GITHUB_TOKEN: 't' }))).status, 502)
})
