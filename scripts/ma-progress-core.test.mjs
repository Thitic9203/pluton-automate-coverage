// Tests for public/ma-progress-core.mjs — spec docs/sdd/ma-tabs R23–R25.
// Run: node --test scripts/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildMaProgress } from '../public/ma-progress-core.mjs'
import { buildMaProgress as fromBuilder } from './build-ma-progress.mjs'

const NOW = new Date('2026-10-28T10:00:00.000Z')

test('R24: core has no Node-only imports and the builder re-exports the same function', () => {
  const src = readFileSync(new URL('../public/ma-progress-core.mjs', import.meta.url), 'utf8')
  assert.equal(/from\s+['"]node:/.test(src), false)
  assert.equal(fromBuilder, buildMaProgress)
})

test('R25: pages after the first are fetched concurrently and kept in offset order', async () => {
  const suites = [{ id: 1, title: 'MICA1', parent_id: null }]
  const cases = Array.from({ length: 350 }, (_, i) => ({ id: i + 1, suite_id: 1, automation: i < 120 ? 2 : 0 }))
  let inFlight = 0, maxInFlight = 0
  const caseOffsets = []
  const fetchJson = async path => {
    const url = new URL('http://x' + path)
    const limit = Number(url.searchParams.get('limit')), offset = Number(url.searchParams.get('offset'))
    const all = url.pathname.startsWith('/suite/') ? suites : url.pathname.startsWith('/case/') ? cases : []
    if (url.pathname.startsWith('/case/')) caseOffsets.push(offset)
    inFlight++; maxInFlight = Math.max(maxInFlight, inFlight)
    // Later pages answer first, so a naive push would scramble the order.
    await new Promise(r => setTimeout(r, 40 - offset / 10))
    inFlight--
    return { status: true, result: { total: all.length, entities: all.slice(offset, offset + limit) } }
  }
  const out = await buildMaProgress({ fetchJson, now: NOW })
  assert.deepEqual(out.systems.MICA1, { suite: 'MICA1', totalCases: 350, totalAutomated: 120, run: null })
  assert.deepEqual([...caseOffsets].sort((a, b) => a - b), [0, 100, 200, 300])
  assert.ok(maxInFlight >= 3, `expected concurrent pages, max in flight was ${maxInFlight}`)
})

test('R23: a failed page rejects the whole computation (no partial numbers)', async () => {
  const fetchJson = async path => {
    if (path.includes('offset=100')) throw new Error('HTTP 429')
    const all = path.startsWith('/case/') ? Array.from({ length: 150 }, (_, i) => ({ id: i, suite_id: 1, automation: 0 })) : [{ id: 1, title: 'MICA1', parent_id: null }]
    return { status: true, result: { total: all.length, entities: all.slice(0, 100) } }
  }
  await assert.rejects(buildMaProgress({ fetchJson, now: NOW }), /429/)
})

test('R28: retryable() retries 5xx/network failures up to 2 more times, never 4xx', async () => {
  const { retryable } = await import('../public/ma-progress-core.mjs')
  let n = 0
  const flaky = retryable(async () => { n++; if (n < 3) { const e = new Error('HTTP 521'); e.status = 521; throw e } return 'ok' }, 0)
  assert.equal(await flaky('/x'), 'ok'); assert.equal(n, 3)
  let m = 0
  const down = retryable(async () => { m++; const e = new Error('HTTP 521'); e.status = 521; throw e }, 0)
  await assert.rejects(down('/x'), /521/); assert.equal(m, 3)
  let k = 0
  const auth = retryable(async () => { k++; const e = new Error('HTTP 401'); e.status = 401; throw e }, 0)
  await assert.rejects(auth('/x'), /401/); assert.equal(k, 1)
})

test('R29: an aborted (timed-out) request has no status and is retried', async () => {
  const { retryable } = await import('../public/ma-progress-core.mjs')
  let n = 0
  const slowOnce = retryable(async () => { n++; if (n === 1) throw new DOMException('signal timed out', 'TimeoutError'); return 'ok' }, 0)
  assert.equal(await slowOnce('/x'), 'ok'); assert.equal(n, 2)
})

// ── R30–R35: overview (all systems together) ──
import { buildMaOverview } from '../public/ma-progress-core.mjs'
const OV_SUITES = [
  { id: 1, title: 'MICA1', parent_id: null }, { id: 2, title: 'Child', parent_id: 1 },
  { id: 3, title: 'CBMS', parent_id: null }, { id: 9, title: 'Other', parent_id: null },
]
const cf = v => (v === null ? [] : [{ id: 4, value: v }])
// ma-tab-same-layout M1: MA reads Automated from field 97 now; an automated fixture carries 97 = 2 beside the old automation value
const kase = (id, suite_id, automation, type = null) => ({ id, suite_id, automation, custom_fields: [...cf(type), ...(automation === 2 ? [{ id: 97, value: '2' }] : [])] })
function ovMock({ cases, runs = [], results = {} }) {
  const page = (all, url) => {
    const limit = Number(url.searchParams.get('limit')), offset = Number(url.searchParams.get('offset'))
    return { status: true, result: { total: all.length, entities: all.slice(offset, offset + limit) } }
  }
  return async path => {
    const url = new URL('http://x' + path)
    if (url.pathname.startsWith('/suite/')) return page(OV_SUITES, url)
    if (url.pathname.startsWith('/case/')) return page(cases, url)
    if (url.pathname.startsWith('/run/')) return page(runs, url)
    if (url.pathname.startsWith('/result/')) {
      // pyrite-latest-any-run P2: no `run` filter = Qase's project-wide result list, oldest first, each result carrying its run_id
      if (!url.searchParams.has('run')) {
        const endOf = (rid, r) => r.end_time ?? (runs.find(x => String(x.id) === String(rid)) || {}).end_time ?? null
        const flat = Object.entries(results).flatMap(([rid, rs]) => rs.map(r => ({ run_id: Number(rid), ...r, end_time: endOf(rid, r) })))
        flat.sort((a, b) => String(a.end_time || '').localeCompare(String(b.end_time || '')))
        return page(flat, url)
      }
      return page(results[url.searchParams.get('run')] || [], url)
    }
    throw new Error('unexpected ' + path)
  }
}
const NOW2 = new Date('2026-10-28T10:00:00.000Z')

test('R30: a completed run with status 3 (failed) and an end_time is used', async () => {
  const cases = [kase(1, 1, 2, '1')]
  const runs = [{ id: 1, title: 'R', status: 3, status_text: 'failed', start_time: '2026-10-27T19:13:31+07:00', end_time: '2026-10-27T19:13:42+07:00', cases: [1] }]
  const o = await buildMaOverview({ fetchJson: ovMock({ cases, runs, results: { 1: [{ case_id: 1, status: 'failed' }] } }), now: NOW2 })
  assert.equal(o.run.title, 'R')
  assert.equal(o.cases.notPassed, 1)
})

test('R31/R32/R33 + status-follows-automation S1-S3: not automated → waiting whatever the run holds; automated: result wins, none → NOT RUN', async () => {
  const cases = [kase(1, 1, 2), kase(2, 2, 2), kase(3, 3, 2), kase(4, 3, 2), kase(5, 3, 2), kase(6, 1, 0), kase(7, 3, 1), kase(8, 9, 2)]
  const runs = [{ id: 1, title: 'R', status: 1, end_time: '2026-10-27 10:00:00', start_time: '2026-10-27 09:00:00', cases: [1, 2, 3, 4, 6] }]
  const results = { 1: [
    { case_id: 1, status: 'passed' }, { case_id: 2, status: 'failed' }, { case_id: 3, status: 'skipped' },
    { case_id: 4, status: 'blocked' }, { case_id: 6, status: 'passed' }, // 6 is not automated → still waiting
  ] }
  const o = await buildMaOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.equal(o.cases.total, 8) // ma-every-suite E1: case 8 in suite "Other" counts too
  assert.equal(o.cases.waiting, 2) // status-follows-automation S1: 6 and 7 are not automated; 6's passed result does not count
  assert.equal(o.cases.passed, 1) // 1
  assert.equal(o.cases.notPassed, 5) // failed 1 + skipped 1 + blocked 1 + not run 2 (cases 5 and 8)
  assert.deepEqual(o.breakdown, { failed: 1, skipped: 1, notRun: 2, other: { blocked: 1 } })
  assert.equal(o.cases.passed + o.cases.notPassed + o.cases.waiting, o.cases.total)
  assert.equal(o.cases.passed + o.cases.notPassed, o.e2e.six.all.automated) // S3: PASSED + NOT PASSED = Automated
  assert.equal(o.cases.waiting, o.e2e.six.all.not) // S3: TO BE AUTOMATED = hero To be automated
  assert.equal(o.cases.passedPercent, 12.5)
})

test('R35: types from custom field 4 with Empty row; shares add to exactly 100.0; bad value hides card', async () => {
  const cases = [kase(1, 1, 0, '1'), kase(2, 1, 0, '1'), kase(3, 1, 0, '2'), kase(4, 1, 0, '3'), kase(5, 1, 0, '4'), kase(6, 1, 0, null), kase(7, 1, 0, null)]
  const o = await buildMaOverview({ fetchJson: ovMock({ cases }), now: NOW2 })
  assert.equal(o.typesError, null)
  assert.deepEqual(o.types.map(t => [t.key, t.total]), [['happyPath', 2], ['failureScenario', 1], ['edgeCase', 1], ['exceptionalCase', 1], ['empty', 2]])
  assert.equal(o.types.reduce((s, t) => s + t.sharePercent, 0).toFixed(1), '100.0')
  const bad = await buildMaOverview({ fetchJson: ovMock({ cases: [kase(1, 1, 0, '9')] }), now: NOW2 })
  assert.equal(bad.types, null)
  assert.match(bad.typesError, /9/)
})

test('R32: no run at all → run null, every automated case NOT RUN', async () => {
  const o = await buildMaOverview({ fetchJson: ovMock({ cases: [kase(1, 1, 2), kase(2, 1, 0)] }), now: NOW2 })
  assert.equal(o.run, null)
  assert.deepEqual(o.breakdown, { failed: 0, skipped: 0, notRun: 1, other: {} })
})

test('R38: at most 8 requests in flight, pages still in offset order', async () => {
  const suites = [{ id: 1, title: 'MICA1', parent_id: null }]
  const cases = Array.from({ length: 3100 }, (_, i) => ({ id: i + 1, suite_id: 1, automation: 0, custom_fields: [] }))
  let inFlight = 0, maxInFlight = 0
  const fetchJson = async path => {
    const url = new URL('http://x' + path)
    const limit = Number(url.searchParams.get('limit')), offset = Number(url.searchParams.get('offset'))
    const all = url.pathname.startsWith('/suite/') ? suites : url.pathname.startsWith('/case/') ? cases : []
    inFlight++; maxInFlight = Math.max(maxInFlight, inFlight)
    await new Promise(r => setTimeout(r, 30 - (offset / 3100) * 25)) // later pages answer first
    inFlight--
    return { status: true, result: { total: all.length, entities: all.slice(offset, offset + limit) } }
  }
  const o = await buildMaOverview({ fetchJson, now: NOW2 })
  assert.equal(o.cases.total, 3100)
  assert.ok(maxInFlight <= 8, `max in flight was ${maxInFlight}`)
  assert.ok(maxInFlight >= 6, `expected near the cap, was ${maxInFlight}`)
})

test('R40: a request unanswered after the threshold is sent again; first success wins', async () => {
  const { hedged } = await import('../public/ma-progress-core.mjs')
  let calls = 0
  const slowThenFast = hedged(async () => { const n = ++calls; await new Promise(r => setTimeout(r, n === 1 ? 300 : 10)); return 'call' + n }, 50)
  const t0 = Date.now()
  assert.equal(await slowThenFast('/x'), 'call2')
  assert.ok(Date.now() - t0 < 200, 'hedge answer should win before the slow one')
  assert.equal(calls, 2)
})

test('R40: a fast answer sends no second request', async () => {
  const { hedged } = await import('../public/ma-progress-core.mjs')
  let calls = 0
  const fast = hedged(async () => { calls++; return 'ok' }, 50)
  assert.equal(await fast('/x'), 'ok')
  await new Promise(r => setTimeout(r, 80))
  assert.equal(calls, 1)
})

test('R40: both attempts failing rejects', async () => {
  const { hedged } = await import('../public/ma-progress-core.mjs')
  const bad = hedged(async () => { await new Promise(r => setTimeout(r, 70)); throw Object.assign(new Error('HTTP 521'), { status: 521 }) }, 20)
  await assert.rejects(bad('/x'), /521/)
})

// ── spec docs/sdd/live-qase-tabs ──
import * as core from '../public/ma-progress-core.mjs'
const run = (id, end, cases, title = 'Run ' + id) => ({ id, title, status: 1, start_time: end, end_time: end, cases })
// e2e-only R1: OLS and Pyrite count only cases with Qase field 57 "IsE2E" = Yes ("1"); older fixtures are marked Yes
const yes = c => ({ ...c, custom_fields: [...c.custom_fields, { id: 57, value: '1' }] })
// script-prep-flow R17: "automated" = field 97 "Automation Status" holds 2, for OLS and Pyrite alike
const f97 = (c, v = '2') => ({ ...c, custom_fields: [...c.custom_fields, { id: 97, value: v }] })

test('live R2: a case only in an older run keeps that result when the newest run omits it', async () => {
  const cases = [kase(1, 1, 2), kase(2, 3, 2)]
  const runs = [run(1, '2026-10-20 10:00:00', [1, 2]), run(2, '2026-10-27 10:00:00', [2])]
  const results = { 1: [{ case_id: 1, status: 'passed' }, { case_id: 2, status: 'failed' }], 2: [{ case_id: 2, status: 'passed' }] }
  const o = await buildMaOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.equal(o.cases.passed, 2) // case 1 from run 1, case 2 from newer run 2
  assert.equal(o.cases.notPassed, 0)
  assert.equal(o.run.title, 'Run 2')
  assert.equal(o.runsUsed, 2)
})

test('live R2: a 1-case retest run does not touch other cases', async () => {
  const cases = [kase(1, 1, 2), kase(2, 1, 2), kase(3, 1, 2)]
  const runs = [run(8, '2026-10-22 05:00:00', [1, 2, 3]), run(9, '2026-10-23 05:00:00', [3])]
  const results = { 8: [{ case_id: 1, status: 'passed' }, { case_id: 2, status: 'failed' }, { case_id: 3, status: 'failed' }], 9: [{ case_id: 3, status: 'passed' }] }
  const o = await buildMaOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.passed, o.cases.notPassed, o.cases.waiting], [2, 1, 0])
})

test('live R4: the result walk stops once the newest run covers every listed case', async () => {
  const cases = [kase(1, 1, 2), kase(2, 1, 0)]
  const runs = [run(1, '2026-10-20 10:00:00', [1]), run(2, '2026-10-27 10:00:00', [1])]
  const base = ovMock({ cases, runs, results: { 1: [{ case_id: 1, status: 'failed' }], 2: [{ case_id: 1, status: 'passed' }] } })
  const resultCalls = []
  const o = await buildMaOverview({ fetchJson: async p => { if (p.startsWith('/result/')) resultCalls.push(p); return base(p) }, now: NOW2 })
  assert.equal(o.cases.passed, 1)
  assert.equal(o.cases.waiting, 1) // case 2: no run lists it, not automated
  assert.equal(resultCalls.length, 1)
  assert.match(resultCalls[0], /run=2/)
})

test('live R2: inside one run the latest result of a case wins; results of out-of-scope ids are ignored', async () => {
  const cases = [kase(1, 1, 2)]
  const runs = [run(1, '2026-10-27 10:00:00', [1, 99])]
  const results = { 1: [{ case_id: 1, status: 'failed', end_time: '2026-10-27 09:00:00' }, { case_id: 1, status: 'passed', end_time: '2026-10-27 09:30:00' }, { case_id: 99, status: 'failed' }] }
  const o = await buildMaOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.total, o.cases.passed], [1, 1])
})

test('live R1/R5: OLS overview counts every case in the project, typed by field 4', async () => {
  assert.equal(typeof core.buildOlsOverview, 'function')
  const cases = [kase(1, 1, 2, '1'), kase(2, 9, 2, '2'), kase(3, 9, 0, null)].map(yes)
  const runs = [run(6, '2026-10-21 16:11:37', [1, 2])]
  const results = { 6: [{ case_id: 1, status: 'passed' }, { case_id: 2, status: 'failed' }] }
  const o = await core.buildOlsOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.equal(o.project, 'OLS')
  assert.deepEqual([o.cases.total, o.cases.passed, o.cases.notPassed, o.cases.waiting], [3, 1, 1, 1])
  assert.deepEqual(o.types.map(t => [t.key, t.total]), [['happyPath', 1], ['failureScenario', 1], ['edgeCase', 0], ['exceptionalCase', 0], ['empty', 1]])
})

test('pyrite-tab-pluton R2: Pyrite overview reads Qase project Pyrite, every case', async () => {
  assert.equal(typeof core.buildPyriteOverview, 'function')
  const paths = []
  const mock = ovMock({ cases: [f97(kase(1, 1, 0, '1')), kase(2, 9, 0, null)].map(yes), runs: [run(3, '2026-11-27 10:00:00', [1], 'Latest E2E Automation Testing')], results: { 3: [{ case_id: 1, status: 'passed' }] } })
  const o = await core.buildPyriteOverview({ fetchJson: p => { paths.push(p); return mock(p) }, now: NOW2 }) // script-prep-flow R17: field 97
  assert.equal(o.project, 'Pyrite')
  assert.ok(paths.every(p => !/\/(case|run|result|suite)\//.test(p) || /\/(case|run|result|suite)\/Pyrite\b/.test(p)), paths.join(' '))
  assert.deepEqual([o.cases.total, o.cases.passed, o.cases.notPassed, o.cases.waiting], [2, 1, 0, 1])
})

test('live R12: HTTP 429 is retried up to 3 more times, honouring Retry-After', async () => {
  const waits = []
  const realST = globalThis.setTimeout
  globalThis.setTimeout = (fn, ms) => { waits.push(ms); return realST(fn, 0) }
  try {
    let n = 0
    const limited = core.retryable(async () => { n++; if (n < 4) { const e = new Error('Qase HTTP 429'); e.status = 429; e.retryAfter = n === 1 ? 3 : undefined; throw e } return 'ok' }, 0)
    assert.equal(await limited('/x'), 'ok'); assert.equal(n, 4)
    assert.deepEqual(waits, [3000, 4000, 6000])
    let m = 0
    const always = core.retryable(async () => { m++; const e = new Error('Qase HTTP 429'); e.status = 429; throw e }, 0)
    await assert.rejects(always('/x'), /429/); assert.equal(m, 4)
  } finally { globalThis.setTimeout = realST }
})

// ── spec docs/sdd/tab-load-5s ──
test('tab-load-5s R1: a run result list is sized by Qase "filtered", not the project-wide "total"', async () => {
  const cases = [kase(1, 1, 2), kase(2, 1, 2)]
  const runs = [run(50, '2026-10-27 10:00:00', [1, 2])]
  const resultCalls = []
  const fetchJson = async path => {
    const url = new URL('http://x' + path)
    if (url.pathname.startsWith('/result/')) {
      resultCalls.push(path)
      const offset = Number(url.searchParams.get('offset'))
      const ents = offset === 0 ? [{ case_id: 1, status: 'passed' }, { case_id: 2, status: 'failed' }] : []
      return { status: true, result: { total: 1019, filtered: 2, count: ents.length, entities: ents } }
    }
    return ovMock({ cases, runs })(path)
  }
  const o = await buildMaOverview({ fetchJson, now: NOW2 })
  assert.equal(resultCalls.length, 1, `result requests: ${resultCalls.length}`)
  assert.deepEqual([o.cases.passed, o.cases.notPassed], [1, 1])
})

test('tab-load-5s R2 + ma-every-suite E1: cases and runs are requested together; MA needs no suite list', async () => {
  const base = ovMock({ cases: [kase(1, 1, 2)], runs: [] })
  const started = []
  let release
  const gate = new Promise(r => { release = r })
  const p = buildMaOverview({ fetchJson: async path => { started.push(path.split('?')[0].split('/')[1]); await gate; return base(path) }, now: NOW2 })
  await new Promise(r => setTimeout(r, 10))
  assert.deepEqual([...new Set(started)].sort(), ['case', 'run'])
  release(); await p
})

test('tab-load-5s R3/R4: planned run results load concurrently (max 8 in flight) and equal the serial walk', async () => {
  const N = 30
  const cases = Array.from({ length: N }, (_, i) => kase(i + 1, 1, 2))
  // run k (newer = higher k) lists case k only, so all 30 runs are needed
  const runs = Array.from({ length: N }, (_, i) => run(i + 1, `2026-10-${String(1 + (i % 27)).padStart(2, '0')} ${String(10 + Math.floor(i / 27)).padStart(2, '0')}:00:00`, [i + 1]))
  const results = Object.fromEntries(runs.map(r => [r.id, [{ case_id: r.id, status: r.id % 3 ? 'passed' : 'failed' }]]))
  const base = ovMock({ cases, runs, results })
  let inFlight = 0, max = 0, maxResults = 0, resultsInFlight = 0
  const fetchJson = async path => {
    const isRes = path.startsWith('/result/')
    inFlight++; max = Math.max(max, inFlight)
    if (isRes) { resultsInFlight++; maxResults = Math.max(maxResults, resultsInFlight) }
    await new Promise(r => setTimeout(r, 5))
    inFlight--; if (isRes) resultsInFlight--
    return base(path)
  }
  const o = await buildMaOverview({ fetchJson, now: NOW2 })
  assert.ok(max <= 8, `max in flight ${max}`)
  assert.ok(maxResults >= 6, `results should overlap, max ${maxResults}`)
  assert.equal(o.runsUsed, N)
  assert.equal(o.cases.passed, runs.filter(r => r.id % 3).length)
  assert.equal(o.cases.notPassed, runs.filter(r => !(r.id % 3)).length)
})

// ── spec docs/sdd/pyrite-automation-only ──
// qase-latest-run-link K7 (pluton-ai-agent qase-latest-run L12) replaces the "Pyrite Automate ·" run filter of R3/R4
test('pyrite-latest-any-run P1 (replaces qase-latest-run L12) + script-prep-flow R17: every run counts, each case from its newest result; field-97 case with no result = not run; others = to be automated', async () => {
  const cases = [f97(kase(1, 1, 0)), f97(kase(2, 1, 0)), kase(3, 1, 0), { ...kase(4, 1, 0), automation: 2 }].map(yes) // case 4: system automation=2 only, no field 97
  const runs = [
    run(10, '2026-11-20 10:00:00', [1, 3], 'PYR-779 manual retest'),
    run(11, '2026-11-28 20:59:53', [1], 'Latest E2E Automation Testing'),
    run(12, '2026-11-29 09:00:00', [1, 3], 'Pyrite Automate · dev · old round (L8 deletes these)'),
    run(13, '2026-11-29 10:00:00', [1], 'Latest E2E Automation Testing (copy)'),
  ]
  const results = { 10: [{ case_id: 1, status: 'failed' }, { case_id: 3, status: 'passed' }], 11: [{ case_id: 1, status: 'passed' }],
    12: [{ case_id: 1, status: 'failed' }, { case_id: 3, status: 'passed' }], 13: [{ case_id: 1, status: 'failed' }] }
  const resultCalls = []
  const base = ovMock({ cases, runs, results })
  const o = await core.buildPyriteOverview({ fetchJson: p => { if (p.startsWith('/result/')) resultCalls.push(p); return base(p) }, now: NOW2 })
  // case 1: newest result over all runs = run 13 (29 Nov 10:00, failed) -> not passed; case 2 field 97 Automated but no result anywhere -> not run;
  // case 3 only manual -> to be automated; case 4 system automation=2 ignored
  assert.deepEqual([o.cases.passed, o.cases.notPassed, o.cases.waiting], [0, 2, 2])
  assert.equal(o.breakdown.failed, 1)
  assert.equal(o.breakdown.notRun, 1)
  assert.equal(o.run.title, 'Latest E2E Automation Testing (copy)')
  assert.ok(resultCalls.every(p => /^\/result\/Pyrite\?limit=\d+&offset=\d+$/.test(p)), resultCalls.join(' ')) // project-wide list, no per-run walk
})

test('script-prep-flow R17: Pyrite "automated" is field 97, the test-title id list is no longer read', async () => {
  const cases = [f97(kase(1, 1, 0)), kase(2, 1, 0)].map(yes)
  const o = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs: [] }), now: NOW2 }) // no id list argument any more
  assert.deepEqual([o.cases.total, o.cases.notPassed, o.cases.waiting], [2, 1, 1])
})

test('script-prep-flow R17: field 97 is read as a list (any entry 2), never a substring', () => {
  const c = v => ({ custom_fields: [{ id: 97, value: v }] })
  assert.equal(core.automationStatusAutomated(c('2')), true)
  assert.equal(core.automationStatusAutomated(c('1,2')), true)
  assert.equal(core.automationStatusAutomated(c(' 1 , 2 ')), true)
  assert.equal(core.automationStatusAutomated(c(['1', '2'])), true)
  assert.equal(core.automationStatusAutomated(c(2)), true)
  assert.equal(core.automationStatusAutomated(c('12')), false)
  assert.equal(core.automationStatusAutomated(c('1')), false)
  assert.equal(core.automationStatusAutomated({ custom_fields: [] }), false)
})

test('script-prep-flow R17: six numbers per project — all / Yes / No, each automated (field 97) vs not; they add up', async () => {
  // Yes: 1 auto, 2 auto, 3 not · No: 4 auto, 5 not, 6 not · unclassified: 7 auto, 8 not
  const cases = [e2e(1, '1', { f97: 1 }), e2e(2, '1', { f97: 1 }), e2e(3, '1'), e2e(4, '2', { f97: 1 }), e2e(5, '2'), e2e(6, '2'), e2e(7, undefined, { f97: 1 }), e2e(8)]
  for (const build of ['buildOlsOverview', 'buildPyriteOverview']) {
    const o = await core[build]({ fetchJson: ovMock({ cases }), now: NOW2 })
    assert.deepEqual(o.e2e.six, { all: { automated: 4, not: 4 }, yes: { automated: 2, not: 1 }, no: { automated: 1, not: 2 } }, build)
    assert.equal(o.e2e.six.all.automated + o.e2e.six.all.not, o.e2e.projectTotal)
    assert.equal(o.e2e.unclassified, 2)
  }
})

test('live-qase-tabs R3a: OLS reads "Automation Status" custom field 97, not the system automation field', async () => {
  const k = (id, auto, f97) => ({ id, suite_id: 9, automation: auto, custom_fields: [...(f97 === null ? [] : [{ id: 97, value: f97 }]), { id: 57, value: '1' }] })
  const cases = [k(1, 0, '2'), k(2, 0, '2'), k(3, 2, '1'), k(4, 0, '2'), k(5, 2, null)]
  const runs = [run(5, '2026-11-27 10:00:00', [4])]
  const o = await core.buildOlsOverview({ fetchJson: ovMock({ cases, runs, results: { 5: [{ case_id: 4, status: 'passed' }] } }), now: NOW2 })
  // 1, 2: field 97 Automated, no result -> not run; 4: passed; 3: system field says automated but field 97 Manual with no reason line
  // -> to be automated (automate-yes-only R4); 5: system field says automated but no field 97 -> to be automated
  assert.deepEqual([o.cases.passed, o.cases.notPassed, o.cases.waiting, o.breakdown.notRun], [1, 2, 2, 2])
  assert.equal(o.cases.total, 5); assert.equal(o.manualExcluded, 0)
})

// ---- spec docs/sdd/e2e-only ----
const e2e = (id, v, extra = {}) => ({ id, suite_id: 9, automation: 0, custom_fields: [...(v === undefined ? [] : [{ id: 57, value: v }]), ...(extra.f97 ? [{ id: 97, value: '2' }] : []), ...(extra.type ? [{ id: 4, value: extra.type }] : [])] })

test('qase-latest-run L4 (4 Dec 2026): OLS status block counts EVERY case; automated Yes and No alike are run, unautomated are to be automated', async () => {
  // 1 Yes passed, 2 Yes scripted not run, 3 Yes to be automated, 4 No passed, 5 No scripted not run, 6 unclassified to be automated, 7 unclassified failed, 8 empty value to be automated
  const cases = [e2e(1, '1', { f97: 1, type: '1' }), e2e(2, '1', { f97: 1, type: '2' }), e2e(3, '1'), e2e(4, '2', { f97: 1, type: '1' }), e2e(5, '2', { f97: 1 }), e2e(6), e2e(7, undefined, { f97: 1 }), e2e(8, '')]
  const runs = [run(5, '2026-12-01 10:00:00', [1, 4, 7])]
  const results = { 5: [{ case_id: 1, status: 'passed' }, { case_id: 4, status: 'passed' }, { case_id: 7, status: 'failed' }] }
  const o = await core.buildOlsOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.total, o.cases.passed, o.cases.notPassed, o.cases.waiting], [8, 2, 3, 3])
  assert.deepEqual([o.breakdown.failed, o.breakdown.notRun], [1, 2])
  assert.deepEqual(o.e2e, { field: 57, yes: 3, no: 2, unclassified: 3, projectTotal: 8, six: { all: { automated: 5, not: 3 }, yes: { automated: 2, not: 1 }, no: { automated: 2, not: 0 } } })
  assert.equal(o.types.reduce((s, t) => s + t.total, 0), 8)
})

test('qase-latest-run L4 (4 Dec 2026): Pyrite status block counts every case of the Latest run, isE2E Yes or No', async () => {
  const cases = [e2e(1, '1'), e2e(2, '1'), e2e(3, '2'), e2e(4)]
  const runs = [run(11, '2026-12-01 10:00:00', [1, 3, 4], 'Latest E2E Automation Testing')]
  const results = { 11: [{ case_id: 1, status: 'passed' }, { case_id: 3, status: 'passed' }, { case_id: 4, status: 'failed' }] }
  const o = await core.buildPyriteOverview({ fetchJson: ovMock({ cases: cases.map(c => f97(c)), runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.total, o.cases.passed, o.cases.notPassed, o.cases.waiting, o.breakdown.notRun], [4, 2, 2, 0, 1])
  assert.deepEqual(o.e2e, { field: 57, yes: 2, no: 1, unclassified: 1, projectTotal: 4, six: { all: { automated: 4, not: 0 }, yes: { automated: 2, not: 0 }, no: { automated: 1, not: 0 } } })
})

test('qase-latest-run L4 (4 Dec 2026): every case unclassified still counts in the status block; sum check holds', async () => {
  const o = await core.buildOlsOverview({ fetchJson: ovMock({ cases: [e2e(1), e2e(2)], runs: [run(5, '2026-12-01 10:00:00', [1])], results: { 5: [{ case_id: 1, status: 'passed' }] } }), now: NOW2 })
  // status-follows-automation S1, S3: neither case is automated (no field 97), so case 1's passed result does not count
  assert.deepEqual([o.cases.total, o.cases.passed, o.cases.notPassed, o.cases.waiting], [2, 0, 0, 2])
  assert.deepEqual(o.e2e, { field: 57, yes: 0, no: 0, unclassified: 2, projectTotal: 2, six: { all: { automated: 0, not: 2 }, yes: { automated: 0, not: 0 }, no: { automated: 0, not: 0 } } })
})

test('e2e-only edge: a numeric field 57 value is read as text', async () => {
  const o = await core.buildOlsOverview({ fetchJson: ovMock({ cases: [e2e(1, 1), e2e(2, 2)] }), now: NOW2 })
  assert.deepEqual([o.e2e.yes, o.e2e.no], [1, 1])
})

test('e2e-only R6: an unknown IsE2E value fails the build with the reason', async () => {
  await assert.rejects(core.buildOlsOverview({ fetchJson: ovMock({ cases: [e2e(1, '1'), e2e(2, '3')] }), now: NOW2 }), /IsE2E value "3"/)
})

// ma-tab-same-layout M1, M2 (supersedes e2e-only R7): MA reads field 97 and field 57, like OLS and Pyrite
// ma-every-suite E1, E2 (owner 5 Dec 2026 "นับทุก suite"): every root suite counts, not only MICA1/EVMS/ELMS/CBMS
test('ma-tab-same-layout M1/M2 + ma-every-suite E1/E2: MA six numbers from field 97 + field 57; every suite counted', async () => {
  const cases = [
    { id: 1, suite_id: 1, automation: 0, custom_fields: [{ id: 57, value: '2' }, { id: 97, value: '2' }] }, // No, automated by 97
    { id: 2, suite_id: 2, automation: 2, custom_fields: [{ id: 57, value: '1' }, { id: 97, value: '3' }] }, // Yes, built-in says automated, 97 To be Automated
    { id: 3, suite_id: 3, automation: 0, custom_fields: [] }, // unclassified
    { id: 4, suite_id: 9, automation: 2, custom_fields: [{ id: 57, value: '1' }, { id: 97, value: '2' }] }, // suite Other: counted (E1)
    { id: 5, suite_id: 77, automation: 0, custom_fields: [{ id: 57, value: '2' }, { id: 97, value: '3' }] }, // suite not in the list yet: counted (E2)
  ]
  const o = await buildMaOverview({ fetchJson: ovMock({ cases }), now: NOW2 })
  assert.equal(o.cases.total, 5)
  assert.deepEqual(o.e2e.six, { all: { automated: 2, not: 3 }, yes: { automated: 1, not: 1 }, no: { automated: 1, not: 1 } })
  assert.equal(o.e2e.unclassified, 1)
  assert.equal(o.e2e.projectTotal, 5)
  assert.equal(o.cases.waiting, 3) // cases 2 and 5 wait: field 97 is not Automated; case 3 has no 97
})

// automate-yes-only R1, R3 (owner 15 Dec 2026): a Pyrite case on the manual list (Automate = No) leaves every count; no list = unchanged
test('automate-yes-only R1 R3: a listed Pyrite case is out of total, waiting and the six numbers; without the list nothing changes', async () => {
  const cases = [f97(kase(1, 1, 0)), kase(2, 1, 0), kase(3, 1, 0)].map(yes)
  const all = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs: [] }), now: NOW2 })
  const cut = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs: [] }), now: NOW2, manualIds: new Set([3]) })
  assert.equal(all.cases.total, 3); assert.equal(cut.cases.total, 2)
  assert.equal(cut.cases.waiting, all.cases.waiting - 1)
  assert.equal(cut.e2e.six.all.not, all.e2e.six.all.not - 1)
  assert.equal(cut.manualExcluded, 1); assert.equal(all.manualExcluded, null)
})

// automate-yes-only R4 (owner 16 Dec 2026 "แก้จ้า OLS ด้วยจ้า"): an OLS field-97 Manual case WITH a `Manual (…):` reason line leaves every
// count; one without the line is a not-yet-scripted case (automation-sync.ts writes Manual for those) and stays To be automated
const why = (c, text) => ({ ...c, description: `ขั้นตอน\n${text}\nisE2E: Yes — x` })
test('automate-yes-only R4: only a Manual case with a reason line leaves the counts; a bare Manual stays To be automated', async () => {
  const cases = [f97(kase(1, 1, 0)), kase(2, 1, 0),
    why(f97(kase(3, 1, 0), '1'), 'Manual (NOT RUNNABLE บน DEV): ต้องใช้บัญชีที่ยังไม่มี (a.ts:1) · ปลดล็อก: เจ้าของงานยืนยัน'),
    f97(kase(4, 1, 0), '1')].map(yes)
  const o = await core.buildOlsOverview({ fetchJson: ovMock({ cases, runs: [] }), now: NOW2 })
  assert.equal(o.cases.total, 3)
  assert.equal(o.manualExcluded, 1)
  assert.equal(o.e2e.six.all.not, 2) // cases 2 and 4 are To be automated
  assert.deepEqual(o.manualCases.map(c => [c.id, c.reason]), [[3, 'ต้องใช้บัญชีที่ยังไม่มี']])
})

test('automate-yes-only R5: manualReasonOf keeps the short Thai reason', () => {
  assert.equal(core.manualReasonOf({ description: 'x\nManual (NOT RUNNABLE บน DEV): ลำดับคิวไม่ตรง (media.adapter.ts:559 และผล API) · ปลดล็อก: y' }), 'ลำดับคิวไม่ตรง')
  assert.equal(core.manualReasonOf({ description: 'isE2E: No — UI only' }), null)
})

// automate-yes-only R6 (owner 16 Dec 2026 "ตารางและ logic ของ 3 tab ใช้เหมือนกันนะ"): the same rule on MA and Pyrite
test('automate-yes-only R6: MA drops a Manual case with a reason line; Pyrite drops listed and reason-line cases, reason from either', async () => {
  const r = 'Manual (NOT RUNNABLE บน DEV): ใช้ ThaID เท่านั้น'
  const ma = await core.buildMaOverview({ fetchJson: ovMock({ cases: [f97(kase(1, 1, 0)), why(f97(kase(2, 1, 0), '1'), r), f97(kase(3, 1, 0), '1')].map(yes), runs: [] }), now: NOW2 })
  assert.equal(ma.cases.total, 2); assert.deepEqual(ma.manualCases.map(c => [c.id, c.code, c.reason]), [[2, 'MA', 'ใช้ ThaID เท่านั้น']])
  const cases = [f97(kase(1, 1, 0)), kase(2, 1, 0), why(f97(kase(3, 1, 0), '1'), r)].map(yes)
  const py = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs: [] }), now: NOW2, manualIds: new Map([[2, 'ไม่มีบัญชีทดสอบ']]) })
  assert.equal(py.cases.total, 1); assert.equal(py.manualExcluded, 2)
  assert.deepEqual(py.manualCases.map(c => [c.id, c.code, c.reason]), [[2, 'PYRITE', 'ไม่มีบัญชีทดสอบ'], [3, 'PYRITE', 'ใช้ ThaID เท่านั้น']])
  const noList = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs: [] }), now: NOW2 })
  assert.equal(noList.cases.total, 3); assert.equal(noList.manualExcluded, null) // R3 unchanged
})

// ── spec docs/sdd/pyrite-latest-any-run (owner 22 Dec 2026 "แก้ให้นับทุก run") ──
const openRun = (id, title, cases) => ({ id, title, status: 0, start_time: '2026-12-21 22:00:00', end_time: null, cases })
const FIXED = (extra = {}) => ({ ...extra })

test('any-run P1/P2: a newer failed result in an open run beats an older passed one; a run that lists a case with no result hides nothing', async () => {
  const cases = [f97(kase(1, 1, 0)), f97(kase(2, 1, 0)), f97(kase(3, 1, 0))].map(yes)
  const runs = [run(11, '2026-12-16 11:22:14', [1, 2, 3], 'Latest Automation Testing'), openRun(20, 'W4 PYR-9 post-merge', [1, 2])]
  const results = {
    11: [{ case_id: 1, status: 'passed' }, { case_id: 2, status: 'passed' }, { case_id: 3, status: 'passed' }],
    20: [{ case_id: 1, status: 'failed', end_time: '2026-12-21 22:40:00' }], // run 20 lists case 2 but holds no result for it
  }
  const o = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.passed, o.cases.notPassed, o.cases.waiting], [2, 1, 0])
  assert.deepEqual([o.breakdown.failed, o.breakdown.notRun], [1, 0])
})

test('any-run P1: a case that is not automated stays TO BE AUTOMATED whatever any run holds; automated with no result anywhere is not run', async () => {
  const cases = [f97(kase(1, 1, 0)), kase(2, 1, 0), f97(kase(3, 1, 0))].map(yes)
  const runs = [openRun(20, 'W4 PYR-9 post-merge', [1, 2])]
  const results = { 20: [{ case_id: 1, status: 'passed', end_time: '2026-12-21 22:40:00' }, { case_id: 2, status: 'passed', end_time: '2026-12-21 22:41:00' }] }
  const o = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.passed, o.cases.notPassed, o.cases.waiting, o.breakdown.notRun], [1, 1, 1, 1])
})

test('any-run P2: equal end_time, the later result in the list wins; a result of an out-of-scope case id is ignored', async () => {
  const cases = [f97(kase(1, 1, 0))].map(yes)
  const runs = [run(1, '2026-12-20 10:00:00', [1]), run(2, '2026-12-20 10:00:00', [1])]
  const results = { 1: [{ case_id: 1, status: 'passed', end_time: '2026-12-20 10:00:00' }, { case_id: 99, status: 'failed', end_time: '2026-12-22 10:00:00' }], 2: [{ case_id: 1, status: 'failed', end_time: '2026-12-20 10:00:00' }] }
  const o = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.total, o.cases.passed, o.cases.notPassed], [1, 0, 1]) // run 2 comes later in the list
})

test('any-run P3: run names the run of the newest counted result (id, title, its end_time) and the source', async () => {
  const cases = [f97(kase(1, 1, 0)), f97(kase(2, 1, 0))].map(yes)
  const runs = [run(11, '2026-12-16 11:22:14', [1, 2], 'Latest Automation Testing'), openRun(20, 'W4 PYR-9 post-merge', [2])]
  const results = { 11: [{ case_id: 1, status: 'passed' }], 20: [{ case_id: 2, status: 'passed', end_time: '2026-12-21 22:40:00' }] }
  const o = await core.buildPyriteOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.run.id, o.run.title, o.run.completedAt], [20, 'W4 PYR-9 post-merge', '2026-12-21 22:40:00'])
  assert.equal(o.resultSource, 'any-run')
  assert.equal(o.runsUsed, 2) // two runs supply a counted result
})

test('any-run P2/P5: results come from the project-wide list (no run filter), all runs are read for titles, no per-run result walk', async () => {
  const cases = [f97(kase(1, 1, 0))].map(yes)
  const runs = [run(11, '2026-12-16 11:22:14', [1], 'Latest Automation Testing')]
  const base = ovMock({ cases, runs, results: { 11: [{ case_id: 1, status: 'passed' }] } })
  const paths = []
  await core.buildPyriteOverview({ fetchJson: p => { paths.push(p); return base(p) }, now: NOW2 })
  const resultPaths = paths.filter(p => p.startsWith('/result/'))
  assert.ok(resultPaths.length >= 1 && resultPaths.every(p => /^\/result\/Pyrite\?limit=\d+&offset=\d+$/.test(p)), resultPaths.join(' '))
  assert.ok(paths.filter(p => p.startsWith('/run/')).every(p => !/status=complete/.test(p)), paths.join(' '))
})

test('any-run P4: a rejected result page rejects the whole build (no partial numbers)', async () => {
  const cases = [f97(kase(1, 1, 0))].map(yes)
  const base = ovMock({ cases, runs: [run(11, '2026-12-16 11:22:14', [1], 'Latest Automation Testing')], results: { 11: [{ case_id: 1, status: 'passed' }] } })
  await assert.rejects(core.buildPyriteOverview({ fetchJson: p => (p.startsWith('/result/') ? Promise.reject(new Error('Qase HTTP 500')) : base(p)), now: NOW2 }), /500/)
})

test('any-run P6: the OLS build keeps the Latest-run walk (an open run and a newer result elsewhere change nothing)', async () => {
  const cases = [f97(kase(1, 1, 0))].map(yes)
  const runs = [run(6, '2026-12-16 11:22:14', [1], 'Latest Automation Testing'), openRun(20, 'W4 post-merge', [1])]
  const results = { 6: [{ case_id: 1, status: 'passed' }], 20: [{ case_id: 1, status: 'failed', end_time: '2026-12-21 22:40:00' }] }
  const o = await core.buildOlsOverview({ fetchJson: ovMock({ cases, runs, results }), now: NOW2 })
  assert.deepEqual([o.cases.passed, o.cases.notPassed], [1, 0])
  assert.equal(o.resultSource, 'latest-run')
})
