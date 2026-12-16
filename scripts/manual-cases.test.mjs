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

// 8 Dec 2026 (owner "หาทางจนถึงที่สุด ทำมาให้ได้เอง ไม่รอเรา"): the Pages token cannot read the private repo, so the function serves the
// committed copy public/data/manual-cases.json (same shape, synced from pluton-ai-agent docs/automate/manual-cases.json) whenever the
// live read is not configured or fails; the copy is checked with the same shape check, and a bad copy is still a 502 (never a number).
const assets = (body, status = 200) => ({ fetch: async (req) => { assert.match(String(req.url || req), /\/data\/manual-cases\.json$/); return new Response(body, { status }) } })
test('function: no token or a failed live read serves the committed copy from ASSETS; a bad copy is 502', async t => {
  stubCaches(t)
  const ok = await onRequest(ctx({ ASSETS: assets(JSON.stringify(fixture)) }))
  assert.equal(ok.status, 200); assert.deepEqual(await ok.json(), fixture)
  t.mock.method(globalThis, 'fetch', async () => new Response('nope', { status: 404 }))
  const fb = await onRequest(ctx({ GITHUB_TOKEN: 't', ASSETS: assets(JSON.stringify(fixture)) }))
  assert.equal(fb.status, 200); assert.deepEqual(await fb.json(), fixture)
  assert.equal((await onRequest(ctx({ ASSETS: assets('{"cases":1}') }))).status, 502)
  assert.equal((await onRequest(ctx({ ASSETS: assets('', 404) }))).status, 502)
})

test('the committed copy public/data/manual-cases.json passes the shape check', async () => {
  const { readFileSync } = await import('node:fs')
  const { manualCasesValid } = await import('../public/manual-cases-core.mjs')
  assert.equal(manualCasesValid(JSON.parse(readFileSync(new URL('../public/data/manual-cases.json', import.meta.url), 'utf8'))), true)
})

test('automate-yes-only R1 R4: pyriteManualIds reads PYRITE-<id> rows only', async () => {
  const { pyriteManualIds } = await import('../public/manual-cases-core.mjs')
  const s = pyriteManualIds({ cases: [{ project: 'PYR', caseId: 'PYRITE-3800' }, { project: 'OLS', caseId: 'REC-003' }, { project: 'PYR', caseId: 'PYRITE-2742' }] })
  assert.deepEqual([...s].sort((a, b) => a - b), [2742, 3800])
})

// automate-yes-only R5 (owner 16 Dec 2026): the OLS Manual table from the live Qase read
test('automate-yes-only R5 R6: Manual table: Qase links, Thai headers, pinned header, 25 a page with 25/50/75/100', async () => {
  const mc = await import('../public/manual-cases-core.mjs')
  const rows = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, code: 'OLS', title: `เคส ${i + 1} <b>`, module: 'โมดูล A', reason: 'เหตุผล' }))
  const html = mc.manualSection(rows)
  assert.match(html, /Manual Test Cases Excluded from Automation Coverage/)
  assert.match(html, /not counted in the figures above/)
  for (const h of ['Case ID', 'Test Case', 'Module', 'Reason']) assert.match(html, new RegExp(`<th scope="col"[^>]*>${h}</th>`))
  assert.match(html, /href="https:\/\/app\.qase\.io\/case\/OLS-1" target="_blank" rel="noopener"/)
  assert.equal((html.match(/<tr data-row/g) || []).length, 25)
  assert.match(html, /Page 1 of 3/)
  // R5b: rows per page is a dropdown menu (button + listbox), never a native select
  assert.match(html, /<button type="button" data-mc-menu aria-haspopup="listbox" aria-expanded="false"[^>]*>Rows per page: 25/)
  for (const n of [25, 50, 75, 100]) assert.match(html, new RegExp(`<li role="option" data-mc-size="${n}" aria-selected="${n === 25}"`))
  assert.ok(!html.includes('<select'), 'no native select')
  assert.ok(!html.includes('<b>'), 'titles are escaped')
  assert.equal((mc.manualSection(rows, { page: 3, size: 25 }).match(/<tr data-row/g) || []).length, 10)
  assert.match(mc.manualSection([]), /No manual test cases/)
})

test('automate-yes-only R6: the link uses each row Qase code (MA, PYRITE)', async () => {
  const mc = await import('../public/manual-cases-core.mjs')
  const html = mc.manualSection([{ id: 7, code: 'PYRITE', title: 't', module: 'm', reason: 'r' }, { id: 9, code: 'MA', title: 't', module: 'm', reason: 'r' }])
  assert.match(html, /app\.qase\.io\/case\/PYRITE-7"/); assert.match(html, /app\.qase\.io\/case\/MA-9"/)
})

test('automate-yes-only R5b: rows with the same reason sit together (reason, then id)', async () => {
  const mc = await import('../public/manual-cases-core.mjs')
  const rows = [{ id: 9, code: 'OLS', title: 'a', module: 'm', reason: 'ข' }, { id: 3, code: 'OLS', title: 'b', module: 'm', reason: 'ก' }, { id: 1, code: 'OLS', title: 'c', module: 'm', reason: 'ข' }, { id: 5, code: 'OLS', title: 'd', module: 'm', reason: 'ก' }]
  const ids = [...mc.manualSection(rows).matchAll(/case\/OLS-(\d+)"/g)].map(m => Number(m[1]))
  assert.deepEqual(ids, [3, 5, 1, 9])
})

// automate-yes-only R5b (live 16 Dec 2026): the menu click re-renders the slot, so the clicked button is detached by the time the
// document listener runs; "outside" must come from the event path captured at dispatch, never from slot.contains(target)
test('automate-yes-only R5b: a click whose dispatch path holds the slot is inside, even after a re-render detached its target', async () => {
  const mc = await import('../public/manual-cases-core.mjs')
  const slot = { id: 'slot' }
  assert.equal(mc.clickIsOutside([{ id: 'button' }, slot, { id: 'body' }], slot), false)
  assert.equal(mc.clickIsOutside([{ id: 'other' }, { id: 'body' }], slot), true)
  assert.equal(mc.clickIsOutside([], slot), true)
})

// automate-yes-only R5c (owner 16 Dec 2026 "แก้เลย", global UI rule 19 tap target >= 44px): body has zoom: var(--ui-scale) (0.7,
// ui-scale-70 R1), so a plain 44px renders 31px; the Manual table controls size by 44px / --ui-scale, like #app's ui-scale-70 R3
test('automate-yes-only R5c: Manual table controls stay 44px on screen under the body zoom', async () => {
  const { readFileSync } = await import('node:fs')
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
  for (const sel of ['.mcx-nav button', '.mcx-list li']) {
    const rule = html.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{[^}]*\\}'))?.[0] ?? ''
    assert.match(rule, /min-height:\s*calc\(44px \/ var\(--ui-scale\)\)/, `${sel} min-height`)
  }
  assert.match(html.match(/\.mcx-nav button \{[^}]*\}/)[0], /min-width:\s*calc\(44px \/ var\(--ui-scale\)\)/)
})
