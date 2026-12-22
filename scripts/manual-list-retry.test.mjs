// Spec docs/sdd/automate-yes-only R3a: the Manual list read is retried and hedged like the Qase pages before the tab fails open.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as core from '../public/ma-progress-core.mjs'
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')

/** The page's own `if (tab.manual === 'PYR') { ... }` block, run with a fake fetch; returns the manualIds it leaves. */
async function readList(fetch) {
  const block = /let manualIds = null\n(\s*if \(tab\.manual === 'PYR'\) \{[\s\S]*?\n {4}\})\n/.exec(html)[1]
  const fast = { ...core, retryable: f => core.retryable(f, 0), hedged: f => core.hedged(f, 20) }
  return new Function('core', 'tab', 'fetch', 'MA_PAGE_TIMEOUT_MS', `return (async () => { let manualIds = null; ${block}; return manualIds })()`)(fast, { manual: 'PYR' }, fetch, 1000)
}
const good = () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({ cases: [{ caseId: 'PYRITE-7', reason: 'x' }] }) })

test('R3a: one timed-out read of the Manual list is tried again, the list still leaves the counts', async () => {
  let n = 0
  const ids = await readList(async () => { n++; if (n === 1) throw new DOMException('signal timed out', 'TimeoutError'); return good() })
  assert.deepEqual([...ids], [[7, 'x']]); assert.equal(n, 2)
})

test('R3a: a read that hangs is sent a second time (hedge) and the first answer wins', { timeout: 3000 }, async () => {
  let n = 0
  const ids = await readList(() => { n++; return n === 1 ? new Promise(() => {}) : Promise.resolve(good()) })
  assert.deepEqual([...ids], [[7, 'x']]); assert.equal(n, 2)
})

test('R3: every try failing still fails open (null = count every case)', async () => {
  assert.equal(await readList(async () => { throw new Error('down') }), null)
  assert.equal(await readList(async () => ({ ok: false, status: 502, headers: { get: () => null } })), null)
})
