// Spec docs/sdd/tab-load-incremental I1-I12: OLS and Pyrite read only changed results; numbers equal a Full read.
// Run: node --test scripts/*.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildPyriteOverview, buildOlsOverview, buildMaOverview } from '../public/ma-progress-core.mjs'
import { resultSource } from '../public/result-store.mjs'

const NOW = new Date('2026-12-23T06:00:00.000Z')
const at = (d, t) => `2026-12-${d}T${t}+07:00`
const kase = (id, extra = []) => ({ id, title: `c${id}`, suite_id: 1, automation: 2, custom_fields: [{ id: 97, value: '2' }, { id: 57, value: '1' }, ...extra] })
const newestPerCase = list => { const m = new Map(); for (const r of list) { const p = m.get(r.case_id); if (!p || r.end_time >= p.end_time) m.set(r.case_id, r) } return m }

/** A small Qase: run stats follow the results, /result carries both the project-wide total and the filtered count. */
function qase({ cases, runs, results }) {
  const db = { cases, runs, results, urls: [], maxActive: 0, fail: null, delay: 0 }
  let active = 0
  db.fetchJson = async path => {
    db.urls.push(path); active++; db.maxActive = Math.max(db.maxActive, active)
    await new Promise(r => setTimeout(r, db.delay)); active--
    if (db.fail && db.fail.test(path)) throw new Error('page failed')
    const u = new URL('http://q' + path), kind = u.pathname.split('/')[1], q = u.searchParams
    const stats = id => { const s = {}; for (const r of newestPerCase(db.results.filter(x => x.run_id === id)).values()) s[r.status] = (s[r.status] || 0) + 1; return { statuses: s } }
    let list = kind === 'case' ? db.cases : kind === 'suite' ? [{ id: 1, title: 'Suite' }]
      : kind === 'run' ? db.runs.map(r => ({ status: 1, ...r, cases: [...new Set(db.results.filter(x => x.run_id === r.id).map(x => x.case_id))], stats: r.stats || stats(r.id) })) : db.results
    const total = list.length
    if (q.has('run')) list = list.filter(r => r.run_id === Number(q.get('run')))
    if (q.has('from_end_time')) list = list.filter(r => r.end_time.slice(0, 19).replace('T', ' ') >= q.get('from_end_time'))
    const o = Number(q.get('offset')), l = Number(q.get('limit'))
    return structuredClone({ status: true, result: { total, filtered: list.length, count: Math.min(l, list.length), entities: list.slice(o, o + l) } })
  }
  db.reset = () => { db.urls = []; db.maxActive = 0 }
  db.resultUrls = () => db.urls.filter(u => u.startsWith('/result/'))
  return db
}
const storage = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)) } } }
const res = (case_id, run_id, status, end_time) => ({ case_id, run_id, status, end_time })
const run = (id, end_time = at('20', '12:00:00')) => ({ id, title: `run ${id}`, start_time: at('20', '11:00:00'), end_time })
const KEY = 'k'
const world = () => qase({
  cases: Array.from({ length: 12 }, (_, i) => kase(i + 1)),
  runs: [run(1), run(2, at('21', '12:00:00')), run(3, at('22', '12:00:00'))],
  results: [
    ...Array.from({ length: 10 }, (_, i) => res(i + 1, 1, i === 3 ? 'failed' : 'passed', at('20', `10:00:0${i}`))),
    res(4, 2, 'failed', at('21', '10:00:00')), res(5, 2, 'passed', at('21', '10:00:01')),
    res(6, 3, 'skipped', at('22', '10:00:00')), res(7, 3, 'passed', at('22', '10:00:05')),
  ],
})
const BUILD = { Pyrite: buildPyriteOverview, OLS: buildOlsOverview }
const full = (db, p) => BUILD[p]({ fetchJson: db.fetchJson, now: NOW })
async function open(db, p, st, opts = {}) {
  const results = resultSource({ storage: st, key: KEY, now: opts.now || NOW, fresh: Boolean(opts.fresh) })
  const d = await BUILD[p]({ fetchJson: db.fetchJson, now: NOW, results })
  results.commit()
  return d
}
async function warmed(p) { const db = world(), st = storage(); await open(db, p, st); db.reset(); return { db, st } }
const isFull = db => db.urls.some(u => /^\/result\/Pyrite\?limit/.test(u))
async function same(db, p, st, opts) { db.reset(); const d = await open(db, p, st, opts); const urls = db.urls.slice(); db.reset(); assert.deepEqual(d, await full(db, p)); db.urls = urls; return d }

test('I1 I2 I6: an unchanged Pyrite project reads only the delta, same numbers', async () => {
  const { db, st } = await warmed('Pyrite')
  await same(db, 'Pyrite', st)
  assert.deepEqual(db.resultUrls(), ['/result/Pyrite?from_end_time=2026-12-22%2010%3A00%3A05&limit=100&offset=0'])
})

test('I2 I6: new results in a new run are counted, over several opens', async () => {
  const { db, st } = await warmed('Pyrite')
  db.runs.push(run(4, null)); db.results.push(res(4, 4, 'passed', at('23', '09:00:00')), res(11, 4, 'failed', at('23', '09:00:00')))
  assert.equal((await same(db, 'Pyrite', st)).run.id, 4)
  assert.equal(isFull(db), false)
  db.results.push(res(11, 4, 'passed', at('23', '09:10:00')))
  await same(db, 'Pyrite', st)
  assert.equal(isFull(db), false)
  await same(db, 'Pyrite', st)
  assert.equal(isFull(db), false)
})

test('I2 I6: an old result edited in Qase is read again by its run only', async () => {
  const { db, st } = await warmed('Pyrite')
  db.results.find(r => r.run_id === 1 && r.case_id === 1).status = 'failed'
  await same(db, 'Pyrite', st)
  assert.equal(isFull(db), false)
  assert.equal(db.resultUrls().filter(u => u.includes('run=1&')).length, 1)
})

test('I2: a run that is both edited and has new results is not counted twice', async () => {
  const { db, st } = await warmed('Pyrite')
  db.results.find(r => r.run_id === 3 && r.case_id === 6).status = 'passed'
  db.results.push(res(8, 3, 'failed', at('23', '08:00:00')))
  await same(db, 'Pyrite', st)
  assert.equal(isFull(db), false)
})

test('I2: a deleted run leaves the store', async () => {
  const { db, st } = await warmed('Pyrite')
  db.runs = db.runs.filter(r => r.id !== 2); db.results = db.results.filter(r => r.run_id !== 2)
  await same(db, 'Pyrite', st)
  assert.equal(isFull(db), false)
})

test('I4: a late result with an old end_time, or a deleted one that keeps the run stats, gives a Full read in the same load', async () => {
  const a = await warmed('Pyrite')
  a.db.runs.push(run(5)); a.db.results.push(res(12, 5, 'passed', at('19', '09:00:00')))
  await same(a.db, 'Pyrite', a.st)
  assert.equal(isFull(a.db), true)
  const b = await warmed('Pyrite')
  b.db.results.splice(2, 0, res(1, 1, 'failed', at('19', '01:00:00')))
  await same(b.db, 'Pyrite', b.st)
  assert.equal(isFull(b.db), true)
  await same(b.db, 'Pyrite', b.st)
  assert.equal(isFull(b.db), false)
})

test('P1: equal end_time in two runs, the later one in the list wins from the store too; a re-read run in such a tie gives a Full read', async () => {
  const db = world(), st = storage()
  db.results.splice(10, 0, res(9, 2, 'failed', at('20', '10:00:08'))) // same end_time as case 9 in run 1
  await open(db, 'Pyrite', st); db.reset()
  await same(db, 'Pyrite', st)
  assert.equal(isFull(db), false)
  db.results.find(r => r.run_id === 1 && r.case_id === 2).status = 'failed'
  await same(db, 'Pyrite', st)
  assert.equal(isFull(db), true)
})

test('I5: no store, broken store, other version, older than 24 h, fresh, more than 8 changed runs: Full read', async () => {
  for (const bad of ['', 'not json', '{"v":0}', '{"v":1,"runs":[]}']) {
    const db = world(); await same(db, 'Pyrite', storage({ [KEY]: bad })); assert.equal(isFull(db), true, bad)
  }
  const old = await warmed('Pyrite')
  await same(old.db, 'Pyrite', old.st, { now: new Date(NOW.getTime() + 24 * 3600e3 + 1) }); assert.equal(isFull(old.db), true)
  const fresh = await warmed('Pyrite')
  await same(fresh.db, 'Pyrite', fresh.st, { fresh: true }); assert.equal(isFull(fresh.db), true)
  const db = world(), st = storage()
  for (let i = 10; i < 20; i++) { db.runs.push(run(i)); db.results.push(res(1, i, 'passed', at('18', `10:00:${i}`))) }
  await open(db, 'Pyrite', st); db.reset()
  for (const r of db.results) if (r.run_id >= 10 && r.run_id < 19) r.status = 'failed'
  await same(db, 'Pyrite', st); assert.equal(isFull(db), true)
})

test('I5: an incremental open does not push back the 24 h of the last Full read', async () => {
  const { db, st } = await warmed('Pyrite')
  await open(db, 'Pyrite', st, { now: new Date(NOW.getTime() + 20 * 3600e3) }); db.reset()
  await open(db, 'Pyrite', st, { now: new Date(NOW.getTime() + 25 * 3600e3) })
  assert.equal(isFull(db), true)
})

test('a run whose stats do not match the results read is read again next time (cached pages of different age)', async () => {
  const db = world(), st = storage()
  db.runs[0].stats = { statuses: { passed: 10 } }
  await open(db, 'Pyrite', st); db.reset()
  await open(db, 'Pyrite', st)
  assert.equal(db.resultUrls().filter(u => u.includes('run=1&')).length, 1)
})

test('I3 I6: OLS reads a completed run again only when it changed', async () => {
  const { db, st } = await warmed('OLS')
  await same(db, 'OLS', st)
  assert.deepEqual(db.resultUrls(), [])
  db.results.find(r => r.run_id === 2 && r.case_id === 4).status = 'passed'
  await same(db, 'OLS', st)
  assert.deepEqual(db.resultUrls().map(u => u.split('&')[0]), ['/result/OLS?run=2'])
  db.reset(); db.runs.push(run(9, at('23', '10:00:00'))); db.results.push(res(1, 9, 'failed', at('23', '09:30:00')))
  await same(db, 'OLS', st)
  assert.deepEqual(db.resultUrls().map(u => u.split('&')[0]), ['/result/OLS?run=9'])
})

test('I7: a failed page rejects the load and leaves the store as it was', async () => {
  for (const p of ['Pyrite', 'OLS']) {
    const { db, st } = await warmed(p), before = st.m.get(KEY)
    db.results.push(res(1, 1, 'failed', at('23', '09:00:00'))); db.fail = /^\/case\//
    await assert.rejects(open(db, p, st), /page failed/)
    assert.equal(st.m.get(KEY), before)
  }
})

test('I8: storage that throws means a Full read each time, never an error', async () => {
  const st = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('QuotaExceededError') } }
  const db = world()
  await same(db, 'Pyrite', st); assert.equal(isFull(db), true)
  await same(db, 'OLS', st)
})

test('I11 I12: 16 in flight on the incremental path, 8 on a Full read and without a store', async () => {
  const db = world(), st = storage()
  db.cases = Array.from({ length: 2500 }, (_, i) => kase(i + 1)); db.delay = 3
  await open(db, 'Pyrite', st); assert.equal(db.maxActive, 8); db.reset()
  await open(db, 'Pyrite', st); assert.equal(db.maxActive, 16); db.reset()
  await open(db, 'Pyrite', st, { fresh: true }); assert.equal(db.maxActive, 8); db.reset()
  await full(db, 'Pyrite'); assert.equal(db.maxActive, 8)
})

test('I10 I14: suites are requested with cases and runs on OLS and Pyrite; MA asks for none', async () => {
  const manual = { id: 50, title: 'm', suite_id: 1, automation: 0, description: '', custom_fields: [{ id: 97, value: '3' }] }
  for (const p of ['Pyrite', 'OLS']) {
    const db = world(); db.cases.push(manual); await BUILD[p]({ fetchJson: db.fetchJson, now: NOW, ...(p === 'Pyrite' ? { manualIds: new Map([[50, 'x']]) } : {}) })
    assert.ok(db.urls.findIndex(u => u.startsWith('/suite/')) >= 0 && db.urls.findIndex(u => u.startsWith('/suite/')) < 5, p + ' ' + db.urls.join(' '))
  }
  const db = world(); await buildMaOverview({ fetchJson: db.fetchJson, now: NOW })
  assert.equal(db.urls.filter(u => u.startsWith('/suite/')).length, 0)
})

test('the store holds ids, statuses and times only', async () => {
  const { st } = await warmed('Pyrite')
  assert.doesNotMatch(st.m.get(KEY), /title|comment|author|run 1/)
})
