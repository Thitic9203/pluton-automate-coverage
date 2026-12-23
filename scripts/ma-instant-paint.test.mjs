// Spec docs/sdd/ma-tabs R41 — runs the page's MA script block against a minimal fake DOM.
// Run: node --test scripts/*.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
const start = html.indexOf('function maValid(d)')
const end = html.indexOf('// Spec ma-tabs R35')
const block = html.slice(start, end)

const sample = (passed, at) => ({
  measuredAt: at, project: 'MA',
  cases: { total: 10, passed, notPassed: 10 - passed - 2, waiting: 2, passedPercent: passed * 10, notPassedPercent: (8 - passed) * 10, waitingPercent: 20 },
  breakdown: { failed: 8 - passed, skipped: 0, notRun: 0, other: {} },
  types: null, typesError: 'x', run: null,
})

// spec docs/sdd/e2e-only R1, R3, R8 + script-prep-flow R17: OLS numbers carry the e2e block with its six numbers;
// key pluton-ols-overview-six (renamed so a Yes-only payload is never painted as the six-number one)
const OLS_KEY = 'pluton-ols-overview-six'
const sixOf = e => ({ all: { automated: 0, not: e.projectTotal }, yes: { automated: 0, not: e.yes }, no: { automated: 0, not: e.no } })
const e2e = (d, extra = {}) => { const e = { field: 57, yes: d.cases.total, no: 0, unclassified: 0, projectTotal: d.cases.total, ...extra }; return { ...d, e2e: { ...e, six: extra.six || sixOf(e) } } }

// ma-tab-same-layout M3: MA numbers carry the e2e six block like OLS and Pyrite; MA fixtures without one get it here
const MA_KEY = 'mica-ma-overview-six'
const withE2e = d => d && !d.e2e ? e2e(d) : d
function load({ stored, live, view = 'ma', key = MA_KEY, tickets = null, raw = false, fetchImpl = null, abortTimeout = null }) {
  if (view === 'ma' && !raw) { stored = withE2e(stored); const l = live; live = async (...a) => withE2e(await l(...a)) }
  const content = { innerHTML: '', dataset: {} }
  const els = {}
  const urls = []
  const store = new Map(stored ? [[key, JSON.stringify(stored)]] : [])
  const snapshots = []
  const env = {
    document: { getElementById: id => id === 'content' ? content : (els[id] ||= { textContent: '' }) },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    escapeHtml: s => String(s), formatBkkTime: d => d.toISOString(),
    animateOls: () => {}, renderOlsCases: () => {}, maTypesCard: () => '', activeView: view,
    MA_PAGE_TIMEOUT_MS: 10000, TICKETS_TIMEOUT_MS: 10000, AbortSignal: { timeout: abortTimeout || (() => undefined) },
    importCore: async () => ({ retryable: f => f, hedged: f => f, buildMaOverview: live, buildOlsOverview: live }),
    fetch: fetchImpl ? (u, o) => { urls.push(u); return fetchImpl(u, o) } : async u => { urls.push(u); return tickets ? { ok: true, json: async () => tickets } : { ok: false, status: 404 } },
  }
  const src = block.replace("await import('/ma-progress-core.mjs')", 'await importCore()')
  const fn = new Function(...Object.keys(env), `${src}; return { renderMa, renderOls, snap: () => 0 }`)
  const api = fn(...Object.values(env))
  return { api, content, store, snapshots, els, urls }
}

test('R41: saved numbers paint before Qase answers, then live numbers replace them', async () => {
  let release
  const live = () => new Promise(r => { release = () => r(sample(7, '2026-10-28T11:00:00.000Z')) })
  const { api, content, store } = load({ stored: sample(5, '2026-10-28T10:00:00.000Z'), live })
  const done = api.renderMa()
  await new Promise(r => setTimeout(r, 0))
  assert.match(content.innerHTML, /data-count="5"/)
  assert.match(content.innerHTML, /updating from Qase/)
  release(); await done
  assert.match(content.innerHTML, /data-count="7"/)
  assert.doesNotMatch(content.innerHTML, /updating from Qase/)
  assert.equal(JSON.parse(store.get(MA_KEY)).cases.passed, 7)
})

test('R41: a failed live load keeps the saved numbers and says so', async () => {
  const { api, content } = load({ stored: sample(5, '2026-10-28T10:00:00.000Z'), live: async () => { throw new Error('Qase HTTP 521') } })
  await api.renderMa()
  assert.match(content.innerHTML, /data-count="5"/)
  assert.match(content.innerHTML, /failed: Qase HTTP 521/)
})

test('R41/R27: no saved numbers → loading, then live', async () => {
  const { api, content } = load({ stored: null, live: async () => sample(6, '2026-10-28T11:00:00.000Z') })
  const p = api.renderMa()
  assert.match(content.innerHTML, /Loading Qase MA/)
  await p
  assert.match(content.innerHTML, /data-count="6"/)
})

test('R41: an older render that finishes late does not overwrite a newer one', async () => {
  const resolvers = []
  const live = () => new Promise(r => resolvers.push(r))
  const { api, content } = load({ stored: null, live })
  const first = api.renderMa(); const second = api.renderMa()
  await new Promise(r => setTimeout(r, 0))
  resolvers[1](sample(9, '2026-10-28T12:00:00.000Z')); await second
  resolvers[0](sample(1, '2026-10-28T11:00:00.000Z')); await first
  assert.match(content.innerHTML, /data-count="9"/)
})

// ── spec docs/sdd/live-qase-tabs ──
test('live R1/R8: OLS tab is computed live, saved under its own key, MA cache untouched', async () => {
  const { api, content, store } = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => e2e({ ...sample(4, '2026-10-28T11:00:00.000Z'), project: 'OLS' }) })
  await api.renderOls()
  assert.match(content.innerHTML, /OLS · Automation progress/)
  assert.match(content.innerHTML, /data-count="4"/)
  assert.match(content.innerHTML, /Qase project OLS/)
  assert.equal(JSON.parse(store.get(OLS_KEY)).cases.passed, 4)
  assert.equal(store.has(MA_KEY), false)
})

// spec docs/sdd/e2e-only R13, R14, R16 (supersedes live-qase-tabs R16: the site-data file is no longer read)
test('e2e-only R16: OLS ticket card reads /api/ols-tickets on every open, automate-all-wording W6 note and Jira scope shown', async () => {
  const tickets = { measuredAt: new Date().toISOString(), done: 120, withAutomatedCase: 30, percent: 25, unclassified: 0, doneInScope: 684, filters: { automated: 23932, all: 23931 } }
  const { api, content, urls } = load({ view: 'ols', key: OLS_KEY, stored: null, tickets, live: async () => e2e({ ...sample(4, '2026-10-28T11:00:00.000Z'), project: 'OLS' }) })
  await api.renderOls()
  const h = content.innerHTML
  assert.match(h, /30 of 120 tickets<\/div>[\s\S]*updated automatically/) // live-qase-tabs R19: own line
  assert.match(h, /<h3>Done tickets with an automated case<\/h3>/)
  assert.match(h, /Counts every Done ticket in the Jira scope \(684\); a ticket counts as automated when at least one linked case is automated, any case type \(E2E or not\)/) // done-tickets-all-scope D4
  assert.doesNotMatch(h, /automated E2E case|E2E \(Yes\) case/)
  assert.doesNotMatch(h, /at least one linked case, any case type/) // done-tickets-all-scope D4: old W6 wording gone
  assert.doesNotMatch(h, /ยังไม่จัดประเภท \d+ tickets/)
  assert.doesNotMatch(h, /over 2 h|site-data/)
  await api.renderOls()
  assert.equal(urls.filter(u => u === '/api/ols-tickets').length, 2)
  assert.equal(urls.some(u => /site-data/.test(u)), false)
})

test('e2e-only R13/R17: W6: no unclassified-ticket note (isE2E does not gate the figure); a failed or malformed figure shows no number', async () => {
  const withUnc = { measuredAt: new Date().toISOString(), done: 3, withAutomatedCase: 1, percent: 33.3, unclassified: 42, doneInScope: 684 }
  const a = load({ view: 'ols', key: OLS_KEY, stored: null, tickets: withUnc, live: async () => e2e({ ...sample(4, '2026-10-28T11:00:00.000Z'), project: 'OLS' }) })
  await a.api.renderOls()
  assert.doesNotMatch(a.content.innerHTML, /ยังไม่จัดประเภท 42 tickets/)
  const b = load({ view: 'ols', key: OLS_KEY, stored: null, tickets: null, live: async () => e2e({ ...sample(4, '2026-10-28T11:00:00.000Z'), project: 'OLS' }) })
  await b.api.renderOls()
  assert.match(b.content.innerHTML, /Ticket figure not available \(HTTP 404\)/)
  const c = load({ view: 'ols', key: OLS_KEY, stored: null, tickets: { ...withUnc, unclassified: 'x' }, live: async () => e2e({ ...sample(4, '2026-10-28T11:00:00.000Z'), project: 'OLS' }) })
  await c.api.renderOls()
  assert.match(c.content.innerHTML, /Ticket figure not available \(unexpected shape\)/)
  assert.doesNotMatch(c.content.innerHTML, /33\.3%/)
})

test('live R10: the top-right pill shows Updated Date and the refresh line', async () => {
  let release
  const live = () => new Promise(r => { release = () => r(sample(7, '2026-10-28T13:52:00.000Z')) })
  const { api, els } = load({ stored: sample(5, '2026-10-28T10:00:00.000Z'), live })
  const done = api.renderMa()
  await new Promise(r => setTimeout(r, 0))
  assert.equal(els['last-updated'].textContent, 'Updated Date: 2026-10-28T10:00:00.000Z')
  assert.equal(els['live-sub'].textContent, 'Updating from Qase…')
  release(); await done
  assert.equal(els['last-updated'].textContent, 'Updated Date: 2026-10-28T13:52:00.000Z')
  assert.equal(els['live-sub'].textContent, 'Refreshes each time you open this tab')
})

test('live R10: a failed update says so in the pill and keeps the last date', async () => {
  const { api, els } = load({ stored: sample(5, '2026-10-28T10:00:00.000Z'), live: async () => { throw new Error('Qase HTTP 521') } })
  await api.renderMa()
  assert.equal(els['last-updated'].textContent, 'Updated Date: 2026-10-28T10:00:00.000Z')
  assert.equal(els['live-sub'].textContent, 'Update failed — showing the last numbers')
})

// dashboard-top-right-tickets R1 (owner 17 Dec 2026): the Case progress bar is gone; the status cards carry the numbers
test('live R11: a tiny non-zero status still reads <0.1% in its card (no bar any more)', async () => {
  const d = { measuredAt: '2026-10-28T13:00:00.000Z', project: 'MA', runsUsed: 1,
    cases: { total: 2011, passed: 586, notPassed: 1, waiting: 1424, passedPercent: 29.1, notPassedPercent: 0, waitingPercent: 70.8 },
    breakdown: { failed: 1, skipped: 0, notRun: 0, other: {} }, types: null, typesError: 'x', run: null }
  const { api, content } = load({ stored: null, live: async () => d })
  await api.renderMa()
  assert.doesNotMatch(content.innerHTML, /ols-seg-/)
  assert.match(content.innerHTML, /<span class="ols-pct">&lt;0\.1%<\/span>|<span class="ols-pct"><0\.1%<\/span>/)
  assert.doesNotMatch(content.innerHTML, /amber">[^]*?<span class="ols-pct">0%</)
})

test('live R11: no Case progress bar segments on any tab (dashboard-top-right-tickets R1)', async () => {
  const d = { measuredAt: '2026-10-28T13:00:00.000Z', project: 'MA', runsUsed: 1,
    cases: { total: 10, passed: 10, notPassed: 0, waiting: 0, passedPercent: 100, notPassedPercent: 0, waitingPercent: 0 },
    breakdown: { failed: 0, skipped: 0, notRun: 0, other: {} }, types: null, typesError: 'x', run: null }
  const { api, content } = load({ stored: null, live: async () => d })
  await api.renderMa()
  assert.doesNotMatch(content.innerHTML, /ols-seg-/)
  assert.doesNotMatch(content.innerHTML, /Case progress/)
})

test('live R6: notes name the newest run and how many completed runs were used, even when one', async () => {
  const d = { measuredAt: '2026-10-28T13:00:00.000Z', project: 'MA', runsUsed: 1,
    cases: { total: 1, passed: 1, notPassed: 0, waiting: 0, passedPercent: 100, notPassedPercent: 0, waitingPercent: 0 },
    breakdown: { failed: 0, skipped: 0, notRun: 0, other: {} }, types: null, typesError: 'x',
    run: { title: 'Run X', startedAt: '2026-10-28T12:00:00Z', completedAt: '2026-10-28T12:30:00Z' } }
  const { api, content } = load({ stored: null, live: async () => d })
  await api.renderMa()
  assert.match(content.innerHTML, /latest: Run X/)
  assert.match(content.innerHTML, /1 completed run used, each case from its newest/)
})

test('live R18: a type row with 0 cases is not shown; Total still matches', async () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
  const fnSrc = html.slice(html.indexOf('const MA_TYPE_LABELS'), html.indexOf('\n}\n', html.indexOf('function maTypesCard')) + 2)
  const card = new Function('escapeHtml', `${fnSrc}; return maTypesCard`)(s => String(s))
  const d = { cases: { total: 3, passed: 1, notPassed: 1, waiting: 1 }, types: [
    { key: 'happyPath', total: 2, passed: 1, notPassed: 1, waiting: 0, sharePercent: 66.7 },
    { key: 'failureScenario', total: 1, passed: 0, notPassed: 0, waiting: 1, sharePercent: 33.3 },
    { key: 'edgeCase', total: 0, passed: 0, notPassed: 0, waiting: 0, sharePercent: 0 },
    { key: 'exceptionalCase', total: 0, passed: 0, notPassed: 0, waiting: 0, sharePercent: 0 },
    { key: 'empty', total: 0, passed: 0, notPassed: 0, waiting: 0, sharePercent: 0 } ] }
  const out = card(d, v => String(v))
  assert.match(out, /Happy Path/); assert.match(out, /Failure Scenario/)
  assert.doesNotMatch(out, /Edge Case|Exceptional Case|>Empty</)
  assert.match(out, /rowheader">Total/)
})

test('live R19: wording, legend shares, zero sub-statuses hidden', async () => {
  const d = { measuredAt: '2026-10-28T13:00:00.000Z', project: 'OLS', runsUsed: 2,
    cases: { total: 639, passed: 235, notPassed: 199, waiting: 205, passedPercent: 36.8, notPassedPercent: 31.1, waitingPercent: 32.1 },
    breakdown: { failed: 61, skipped: 0, notRun: 80, other: { blocked: 58 } }, types: null, typesError: 'x', run: null }
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => e2e(d) })
  await api.renderOls()
  const h = content.innerHTML
  assert.match(h, /All cases of project OLS on Qase\.io/)
  assert.match(h, /no automated test script yet/)
  assert.match(h, /not run \(script ready\) <b>80<\/b>/)
  assert.match(h, /failed <b>61<\/b>/); assert.match(h, /blocked <b>58<\/b>/)
  assert.doesNotMatch(h, /flaky/); assert.doesNotMatch(h, /skipped <b>0<\/b>/)
  assert.doesNotMatch(h, /Case progress/) // dashboard-top-right-tickets R1
  assert.match(h, /<span class="ols-pct">36\.8%<\/span>/); assert.match(h, /<span class="ols-pct">31\.1%<\/span>/); assert.match(h, /<span class="ols-pct">32\.1%<\/span>/)
})
test('live R19: MA scope wording', async () => {
  const { api, content } = load({ stored: null, live: async () => sample(5, '2026-10-28T11:00:00.000Z') })
  await api.renderMa()
  assert.match(content.innerHTML, /All cases of project MA on Qase\.io/)
})
test('live R19: ticket card puts "updated automatically" on its own line', async () => {
  // e2e-only R13/R14: the figure now always carries unclassified + doneInScope
  const tickets = { measuredAt: new Date().toISOString(), done: 684, withAutomatedCase: 292, percent: 42.7, unclassified: 0, doneInScope: 700 }
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: null, tickets, live: async () => e2e({ ...sample(4, '2026-10-28T11:00:00.000Z'), project: 'OLS' }) })
  await api.renderOls()
  assert.match(content.innerHTML, /292 of 684 tickets<\/div>\s*<div class="card-sub">updated automatically, measured/)
})

// ── spec docs/sdd/e2e-only ──
test('e2e-only R3/R4/R5: OLS shows the Thai criterion, the unclassified count and the notes filter', async () => {
  const d = sample(4, '2026-12-01T03:00:00.000Z')
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => ({ ...allCases(d, 20), project: 'OLS', e2e: { field: 57, yes: 10, no: 3, unclassified: 7, projectTotal: 20, six: { all: { automated: 6, not: 14 }, yes: { automated: 4, not: 6 }, no: { automated: 1, not: 2 } } } }) })
  await api.renderOls()
  const h = content.innerHTML
  assert.match(h, /ประเภทเคส \(isE2E\)/)
  assert.match(h, /<b>Automate ทุกเคส<\/b> ไม่ว่า isE2E จะเป็น Yes หรือ No/)
  assert.doesNotMatch(h, /เกณฑ์คัดเลือกเคส E2E/)
  assert.match(h, /ISTQB/)
  assert.match(h, /ผ่าน API อย่างเดียว/)
  assert.match(h, /ยังไม่จัดประเภท isE2E 7 จาก 20 เคส — ยังนับใน automate ตามปกติ/)
  assert.match(h, />Total cases</)
  assert.doesNotMatch(h, /Total E2E cases/)
  assert.match(h, /every case of the project \(20\); isE2E Yes or No, automated or not/)
})

test('e2e-only R3: no unclassified figure once every case is classified', async () => {
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => e2e({ ...allCases(sample(4, '2026-12-01T03:00:00.000Z'), 15), project: 'OLS' }, { yes: 10, no: 5, projectTotal: 15 }) })
  await api.renderOls()
  assert.doesNotMatch(content.innerHTML, /ยังไม่จัดประเภท/)
  assert.match(content.innerHTML, /ประเภทเคส \(isE2E\)/)
})

test('e2e-only R8: numbers without the e2e block are never painted on OLS (cached or live)', async () => {
  const old = { ...sample(9, '2026-11-30T03:00:00.000Z'), project: 'OLS' }
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: old, live: async () => old })
  await api.renderOls()
  assert.doesNotMatch(content.innerHTML, /data-count="9"/)
  assert.match(content.innerHTML, /unexpected shape/)
})

// ma-tab-same-layout M3, M4 (supersedes e2e-only R7, owner 5 Dec 2026): MA has the OLS/Pyrite layout but no Jira ticket card
test('ma-tab-same-layout M3/M4: MA shows the Automate overview, the isE2E card and the latest-run slot, no Jira filter', async () => {
  const d = { ...allCases(sample(4, '2026-12-05T03:00:00.000Z'), 20), project: 'MA', e2e: SIX }
  const { api, content, urls } = load({ stored: null, live: async () => d })
  await api.renderMa()
  const h = content.innerHTML
  assert.match(h, /<h3 id="ae-h">Automate · MA<\/h3>/)
  assert.match(h, /ประเภทเคส \(isE2E\)/)
  assert.match(h, /data-latest-slot/)
  assert.match(h, />Total cases</)
  assert.match(h, /every case of project MA \(20\)/)
  assert.doesNotMatch(h, /Jira filter|Done tickets with an automated case/)
  assert.equal(urls.some(u => /tickets/.test(u)), false)
})

test('ma-tab-same-layout M3: MA numbers without the six block are never painted; the old key is not read', async () => {
  const a = load({ stored: null, raw: true, live: async () => sample(9, '2026-12-05T03:00:00.000Z') })
  await a.api.renderMa()
  assert.doesNotMatch(a.content.innerHTML, /data-count="9"/)
  assert.match(a.content.innerHTML, /unexpected shape/)
  const old = load({ key: 'mica-ma-overview', raw: true, stored: e2e(sample(9, '2026-12-05T03:00:00.000Z')), live: async () => { throw new Error('offline') } })
  await old.api.renderMa()
  assert.doesNotMatch(old.content.innerHTML, /data-count="9"/)
})

// ---- script-prep-flow R17 (pluton-ai-agent, owner 3 Dec 2026): six numbers per project, above the Yes-only status block ----
const allCases = (d, n) => ({ ...d, cases: { ...d.cases, total: n, waiting: n - d.cases.passed - d.cases.notPassed } }) // status block counts every case: cases.total = e2e.projectTotal
const SIX = { field: 57, yes: 10, no: 3, unclassified: 7, projectTotal: 20, six: { all: { automated: 6, not: 14 }, yes: { automated: 4, not: 6 }, no: { automated: 1, not: 2 } } }

test('script-prep-flow R17: OLS shows all / Yes / No, each automated vs not, above the status cards; unclassified while > 0', async () => {
  const d = { ...allCases(sample(4, '2026-12-03T03:00:00.000Z'), 20), project: 'OLS', e2e: SIX }
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => d })
  await api.renderOls()
  const h = content.innerHTML
  // six-numbers S7-S11 (4 Dec 2026): the overview replaces the three-figure card; percent first, count in brackets
  assert.match(h, /class="chart-card ae-card"/)
  assert.ok(h.indexOf('ae-card') < h.indexOf('class="ols-cards"'), 'the overview sits above the status block')
  assert.match(h, /<h3 id="ae-h">Automate · OLS<\/h3>/) // automate-all-wording W3
  assert.doesNotMatch(h, /Automate E2E|Latest E2E/) // W1
  assert.match(h, /<p class="ae-hero"><span class="ae-hero-k">Automated<\/span> <b>30%<\/b> <span>\(6 เคส\)<\/span><\/p>/) // 6 of 20
  assert.match(h, /<p class="ae-hero-sub">To be automated <b>70%<\/b> <span>\(14 เคส\)<\/span> · ทั้งหมด 20 เคส<\/p>/)
  assert.match(h, /aria-label="ทุกเคส Automated 6 จาก 20 เคส \(30%\)"/)
  assert.match(h, /<b>เคส E2E<\/b><span>ทดสอบทั้ง flow<\/span>/)
  assert.match(h, /<b>เคสย่อย<\/b><span>ไม่ใช่ E2E<\/span>/)
  assert.match(h, /Automated <b>40%<\/b> \(4\/10\)<\/span><span>To be automated <b>60%<\/b> \(6\)/) // IsE2E Yes
  assert.match(h, /Automated <b>33\.3%<\/b> \(1\/3\)<\/span><span>To be automated <b>66\.7%<\/b> \(2\)/) // IsE2E No
  assert.match(h, /aria-label="เคส E2E \(ทดสอบทั้ง flow\) Automated 4 จาก 10 เคส \(40%\)"/)
  assert.match(h, /class="ae-legend"/)
  assert.match(h, /ยังไม่ได้จัดประเภท isE2E 7 เคส/)
  assert.match(h, /รอบทดสอบล่าสุด/)
  assert.match(h, /Qase OLS/)
  assert.doesNotMatch(h, /six-card|six-num/, 'the three-figure card is gone')
  const one = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => ({ ...d, e2e: { ...SIX, no: 9, unclassified: 1, six: { ...SIX.six, no: { automated: 1, not: 8 } } } }) })
  await one.api.renderOls()
  assert.match(one.content.innerHTML, /ยังไม่ได้จัดประเภท isE2E 1 เคส/)
})

test('six-numbers S8: percents add to 100; a tiny share reads <0.1 or 0.3 never 0; zero total reads 0 with no fill; no unclassified line at 0', async () => {
  const six = { all: { automated: 1, not: 299 }, yes: { automated: 1, not: 9 }, no: { automated: 0, not: 290 } }
  const d = { ...allCases(sample(4, '2026-12-03T03:00:00.000Z'), 300), project: 'OLS', e2e: { field: 57, yes: 10, no: 290, unclassified: 0, projectTotal: 300, six } }
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => d })
  await api.renderOls()
  const h = content.innerHTML
  assert.doesNotMatch(h, /ยังไม่ได้จัดประเภท/)
  assert.match(h, /<b>0\.3%<\/b> <span>\(1 เคส\)<\/span>/) // 1 of 300 + largest remainder: 0.3 + 99.7
  assert.match(h, /To be automated <b>99\.7%<\/b>/)
  assert.match(h, /Automated <b>0%<\/b> \(0\/290\)<\/span><span>To be automated <b>100%<\/b> \(290\)/) // no fill element at 0
  const zero = { all: { automated: 0, not: 0 }, yes: { automated: 0, not: 0 }, no: { automated: 0, not: 0 } }
  const z = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => ({ ...sample(0, '2026-12-03T03:00:00.000Z'), cases: { total: 0, passed: 0, notPassed: 0, waiting: 0, passedPercent: 0, notPassedPercent: 0, waitingPercent: 0 }, breakdown: { failed: 0, skipped: 0, notRun: 0, other: {} }, project: 'OLS', e2e: { field: 57, yes: 0, no: 0, unclassified: 0, projectTotal: 0, six: zero } }) })
  await z.api.renderOls()
  assert.match(z.content.innerHTML, /Automated <b>0%<\/b> \(0\/0\)/)
  assert.doesNotMatch(z.content.innerHTML, /NaN/)
})

test('script-prep-flow R17: numbers without the six block (or that do not add up) are never painted; old key ignored', async () => {
  const noSix = { ...sample(9, '2026-11-30T03:00:00.000Z'), project: 'OLS', e2e: { field: 57, yes: 8, no: 0, unclassified: 0, projectTotal: 8 } }
  const a = load({ view: 'ols', key: OLS_KEY, stored: noSix, live: async () => noSix })
  await a.api.renderOls()
  assert.doesNotMatch(a.content.innerHTML, /data-count="9"/)
  assert.match(a.content.innerHTML, /unexpected shape/)
  const bad = { ...noSix, e2e: { ...noSix.e2e, six: { all: { automated: 1, not: 1 }, yes: { automated: 0, not: 8 }, no: { automated: 0, not: 0 } } } }
  const b = load({ view: 'ols', key: OLS_KEY, stored: null, live: async () => bad })
  await b.api.renderOls()
  assert.match(b.content.innerHTML, /unexpected shape/)
  const old = load({ view: 'ols', key: 'mica-ols-overview-e2e', stored: e2e({ ...sample(9, '2026-11-30T03:00:00.000Z'), project: 'OLS' }), live: async () => { throw new Error('offline') } })
  await old.api.renderOls()
  assert.doesNotMatch(old.content.innerHTML, /data-count="9"/, 'the e2e-only key is not read any more')
})

// pluton-ai-agent board-coverage-parity R6b.6 (owner gate 3 11 Dec 2026): a ticket-card fetch that never answers must not hold the
// live numbers; the card fetch carries a timeout signal, so the paint finishes and "updating from Qase" goes away
test('card-fetch-timeout R1: a never-answering ticket card still lets the live OLS numbers paint', async () => {
  const live = async () => e2e(sample(7, '2026-12-11T15:00:00.000Z'))
  const abortTimeout = ms => ({ timeoutMs: ms })
  const fetchImpl = (u, o) => new Promise((_, rej) => { if (o && o.signal && o.signal.timeoutMs) setTimeout(() => rej(new Error('The operation was aborted due to timeout')), 5) })
  const { api, content, els } = load({ stored: e2e(sample(5, '2026-12-11T09:00:00.000Z')), live, view: 'ols', key: OLS_KEY, fetchImpl, abortTimeout })
  const done = api.renderOls()
  const outcome = await Promise.race([done.then(() => 'painted'), new Promise(r => setTimeout(() => r('hung'), 500))])
  assert.equal(outcome, 'painted')
  assert.doesNotMatch(content.innerHTML, /updating from Qase/)
  assert.match(els['tickets-slot'].innerHTML, /Ticket figure not available/) // tab-load-incremental I9: the card fills its own slot, the paint no longer waits for it
  assert.equal(els['live-sub'].textContent, 'Refreshes each time you open this tab')
})

// dashboard-top-right-tickets R2b R2c (owner 17 Dec 2026): the ticket card is in the first paint and fills in place
const TK_OLS = 'pluton-ols-tickets-six'
const tkFig = { measuredAt: '2026-12-17T04:00:00.000Z', done: 120, withAutomatedCase: 30, percent: 25, unclassified: 0, doneInScope: 684 }
const olsLive = () => e2e({ ...sample(4, '2026-10-28T11:00:00.000Z'), project: 'OLS' })
const never = () => new Promise(() => {})
test('dashboard-top-right-tickets R2b: the paint from saved Qase numbers already carries the card saved from the last visit', async () => {
  const { api, content, store } = load({ view: 'ols', key: OLS_KEY, stored: olsLive(), live: never, fetchImpl: never })
  store.set(TK_OLS, JSON.stringify(tkFig))
  api.renderOls()
  await new Promise(r => setTimeout(r, 0))
  assert.match(content.innerHTML, /data-tickets-slot[^>]*>[\s\S]*<h3>Done tickets with an automated case<\/h3>[\s\S]*30 of 120 tickets/)
})
test('dashboard-top-right-tickets R2b: no saved figure -> a placeholder card of the same shape, never an empty cell', async () => {
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: olsLive(), live: never, fetchImpl: never })
  api.renderOls()
  await new Promise(r => setTimeout(r, 0))
  assert.match(content.innerHTML, /data-tickets-slot[^>]*>[\s\S]*<h3>Done tickets with an automated case<\/h3>[\s\S]*Reading Jira/)
  assert.match(content.innerHTML, /ols-top ols-top-2/)
})
test('dashboard-top-right-tickets R2b: the first paint with no saved Qase numbers also has the slot (and still says Loading Qase)', async () => {
  const { api, content } = load({ view: 'ols', key: OLS_KEY, stored: null, live: never, fetchImpl: never })
  api.renderOls()
  await new Promise(r => setTimeout(r, 0))
  assert.match(content.innerHTML, /Loading Qase OLS/)
  assert.match(content.innerHTML, /data-tickets-slot[^>]*>[\s\S]*<h3>Done tickets with an automated case<\/h3>/)
})
test('dashboard-top-right-tickets R2c: the slot fills in place when the card answers, before the Qase read ends, and the figure is saved', async () => {
  const fetchImpl = async u => u === '/api/ols-tickets' ? { ok: true, json: async () => tkFig } : never()
  const { api, content, els, store } = load({ view: 'ols', key: OLS_KEY, stored: olsLive(), live: never, fetchImpl })
  api.renderOls()
  await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0))
  assert.match(els['tickets-slot'].innerHTML, /30 of 120 tickets/)
  assert.equal(JSON.parse(store.get(TK_OLS)).done, 120)
})
test('dashboard-top-right-tickets R2c: a failed card says so in the slot and saves nothing', async () => {
  const fetchImpl = async u => u === '/api/ols-tickets' ? { ok: false, status: 500, json: async () => ({ errorMessage: 'boom' }) } : never()
  const { api, els, store } = load({ view: 'ols', key: OLS_KEY, stored: olsLive(), live: never, fetchImpl })
  api.renderOls()
  await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0))
  assert.match(els['tickets-slot'].innerHTML, /Ticket figure not available \(boom\)/)
  assert.equal(store.get(TK_OLS), undefined)
})
test('dashboard-top-right-tickets R4: the MICA tab has no slot at all', async () => {
  const { api, content } = load({ stored: sample(5, '2026-10-28T10:00:00.000Z'), live: never })
  api.renderMa()
  await new Promise(r => setTimeout(r, 0))
  assert.doesNotMatch(content.innerHTML, /data-tickets-slot/)
})
