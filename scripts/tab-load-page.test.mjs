// Spec docs/sdd/tab-load-incremental I5, I7, I9 and T7: runs the page's own live-tab block and showApp with fakes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resultSource } from '../public/result-store.mjs'
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
const block = html.slice(html.indexOf('function maValid(d)'), html.indexOf('// Spec ma-tabs R35'))
const six = n => ({ automated: 0, not: n })
const payload = { measuredAt: '2026-12-23T05:00:00.000Z', project: 'OLS', cases: { total: 10, passed: 7, notPassed: 1, waiting: 2, passedPercent: 70, notPassedPercent: 10, waitingPercent: 20 },
  breakdown: { failed: 1, skipped: 0, notRun: 0, other: {} }, types: null, typesError: 'x', run: null, manualCases: [],
  e2e: { field: 57, yes: 10, no: 0, unclassified: 0, projectTotal: 10, six: { all: six(10), yes: six(10), no: six(0) } } }

function page({ build, search = '', card, storeModule = { resultSource } }) {
  const store = new Map(), content = { innerHTML: '', dataset: {} }, els = {}
  const env = {
    document: { getElementById: id => id === 'content' ? content : (els[id] ||= { textContent: '', innerHTML: '' }) },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, location: { search },
    escapeHtml: String, formatBkkTime: d => d.toISOString(), animateOls: () => {}, renderOlsCases: () => {}, maTypesCard: () => '', activeView: 'ols',
    MA_PAGE_TIMEOUT_MS: 1000, TICKETS_TIMEOUT_MS: 1000, AbortSignal: { timeout: () => undefined },
    importAny: async p => { if (p !== '/result-store.mjs') return { retryable: f => f, hedged: f => f, findLatestRun: async () => null, buildOlsOverview: build }; if (!storeModule) throw new Error('no module'); return storeModule },
    fetch: () => card,
  }
  const api = new Function(...Object.keys(env), `${block.replaceAll('await import(', 'await importAny(')}; return { renderOls }`)(...Object.values(env))
  return { api, content, store, els }
}
const tick = () => new Promise(r => setTimeout(r, 5))
const never = new Promise(() => {})

test('I9: live numbers paint while the ticket card has not answered; the card then fills its slot', async () => {
  let answer
  const { api, content, els } = page({ build: async () => payload, card: new Promise(r => { answer = r }) })
  const done = api.renderOls()
  await tick()
  assert.match(content.innerHTML, /data-count="7"/); assert.match(content.innerHTML, /Reading Jira/)
  answer({ ok: true, json: async () => ({ done: 4, withAutomatedCase: 2, percent: 50, unclassified: 0, doneInScope: 4, measuredAt: '2026-12-23T05:00:00.000Z' }) })
  await done
  assert.match(els['tickets-slot'].innerHTML, /2 of 4 tickets/)
})

test('I5 I7: the page passes a source, ?fresh=1 makes it a Full read, and the store is saved only after success', async () => {
  const calls = []
  const fake = { resultSource: o => { calls.push(['make', o.key, o.fresh]); return { commit: () => calls.push(['commit']) } } }
  const ok = page({ build: async o => { assert.ok(o.results); return payload }, search: '?fresh=1', card: never, storeModule: fake })
  ok.api.renderOls(); await tick()
  assert.deepEqual(calls, [['make', 'pluton-ols-results-1', true], ['commit']])
  calls.length = 0
  const bad = page({ build: async () => { throw new Error('page failed') }, card: never, storeModule: fake })
  bad.api.renderOls(); await tick()
  assert.deepEqual(calls, [['make', 'pluton-ols-results-1', false]]); assert.match(bad.content.innerHTML, /Could not load OLS/)
})

test('I12: without the store module the tab still loads, with no source', async () => {
  const p = page({ build: async o => { assert.equal(o.results, undefined); return payload }, card: never, storeModule: null })
  p.api.renderOls(); await tick()
  assert.match(p.content.innerHTML, /data-count="7"/)
})

test('T7: a second auth event adds no second set of listeners', () => {
  const src = html.slice(html.indexOf('let appStarted = false'), html.indexOf('// Spec ma-tabs R39: only the hidden'))
  let listeners = 0, navs = 0
  const el = { classList: { remove() {} }, addEventListener: () => { listeners++ }, setAttribute() {} }
  const showApp = new Function('document', 'setupNav', 'activeView', 'renderView', 'usesOldData', 'ensureOldLoader', 'setInterval',
    `${src}; return showApp`)({ getElementById: () => el, documentElement: { getAttribute: () => 'dark' }, addEventListener: () => { listeners++ } }, () => { navs++ }, 'ma', () => {}, () => false, () => {}, () => 0)
  showApp(); const first = listeners; showApp()
  assert.equal(navs, 1); assert.equal(listeners, first)
})
