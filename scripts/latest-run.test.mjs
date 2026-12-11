// Spec docs/sdd/qase-latest-run-link K3 (pluton-ai-agent docs/sdd/qase-latest-run L7): exact title, newest id, none.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LATEST_RUN_TITLE, LEGACY_RUN_TITLES, pickLatestRun, latestRunUrl, findLatestRun } from '../public/ma-progress-core.mjs'

test('K3: title constant is the L1 title', () => {
  assert.equal(LATEST_RUN_TITLE, 'Latest Automation Testing')
  assert.deepEqual(LEGACY_RUN_TITLES, ['Latest E2E Automation Testing'])
})

// automate-all-wording W4: the new title and the legacy title both count; newest completed of either wins
test('W4: legacy title still found until the next round recreates the run', () => {
  assert.deepEqual(pickLatestRun([{ id: 12, title: 'Latest E2E Automation Testing' }]), { id: 12, title: 'Latest E2E Automation Testing' })
})
test('W4: newest completed of new and legacy titles wins', () => {
  const runs = [
    { id: 46, title: 'Latest E2E Automation Testing', end_time: '2026-12-04 10:00:00' },
    { id: 47, title: 'Latest Automation Testing', end_time: '2026-12-05 10:00:00' },
    { id: 48, title: 'Latest Automation Testing', end_time: null },
  ]
  assert.equal(pickLatestRun(runs).id, 47)
})

test('K3: only an exact title counts (Qase search is a substring match)', () => {
  const runs = [
    { id: 50, title: 'Latest E2E Automation Testing (old)' },
    { id: 51, title: 'latest e2e automation testing' },
    { id: 52, title: ' Latest E2E Automation Testing' },
    { id: 12, title: 'Latest E2E Automation Testing' },
  ]
  assert.deepEqual(pickLatestRun(runs), { id: 12, title: 'Latest E2E Automation Testing' })
})

test('K3: several exact titles -> newest (highest) id, whatever the order', () => {
  const runs = [{ id: 7, title: LATEST_RUN_TITLE }, { id: 31, title: LATEST_RUN_TITLE }, { id: 9, title: LATEST_RUN_TITLE }]
  assert.equal(pickLatestRun(runs).id, 31)
})

test('K4: none found -> null', () => {
  assert.equal(pickLatestRun([]), null)
  assert.equal(pickLatestRun([{ id: 3, title: 'OLS Automate · 2026-11-30' }]), null)
  assert.equal(pickLatestRun(undefined), null)
  assert.equal(pickLatestRun([{ title: LATEST_RUN_TITLE }, { id: 'x', title: LATEST_RUN_TITLE }, null]), null)
})

test('K1: dashboard URL per project, id must be a positive integer', () => {
  assert.equal(latestRunUrl('OLS', 31), 'https://app.qase.io/run/OLS/dashboard/31')
  assert.equal(latestRunUrl('Pyrite', 4), 'https://app.qase.io/run/Pyrite/dashboard/4')
  assert.throws(() => latestRunUrl('OLS', 'abc'))
  assert.throws(() => latestRunUrl('CBMS', 3))
})

// review L1: a round that is still posting (open) must not replace the finished run
test('K3: newest completed exact-title run wins over a newer open one', () => {
  const runs = [
    { id: 20, title: LATEST_RUN_TITLE, end_time: '2026-12-01 10:00:00' },
    { id: 25, title: LATEST_RUN_TITLE, end_time: null },
    { id: 22, title: LATEST_RUN_TITLE, end_time: '2026-12-01 11:00:00' },
  ]
  assert.equal(pickLatestRun(runs).id, 22)
})

test('K3: no completed exact-title run -> newest open one', () => {
  const runs = [{ id: 5, title: LATEST_RUN_TITLE }, { id: 8, title: LATEST_RUN_TITLE, end_time: null }, { id: 30, title: 'x', end_time: '2026-12-01 10:00:00' }]
  assert.equal(pickLatestRun(runs).id, 8)
})

// Fake Qase run search: answers /run/<code>?search=…&limit=&offset= from `all`, counting pages.
const fakeSearch = (all, { total = all.length, body = null } = {}) => {
  const calls = []
  const fetchJson = async path => {
    calls.push(path)
    if (body) return body
    const u = new URL('http://x' + path)
    const limit = Number(u.searchParams.get('limit')), offset = Number(u.searchParams.get('offset'))
    return { status: true, result: { total: 999, filtered: total, count: Math.min(limit, Math.max(0, all.length - offset)), entities: all.slice(offset, offset + limit) } }
  }
  return { fetchJson, calls }
}

test('K2 (review L2): more matches than one page -> every page read, newest id found on the last page', async () => {
  const all = Array.from({ length: 230 }, (_, i) => ({ id: i + 1, title: i % 3 ? 'Latest E2E Automation Testing (old)' : LATEST_RUN_TITLE, end_time: '2026-12-01 10:00:00' }))
  all.push({ id: 900, title: LATEST_RUN_TITLE, end_time: '2026-12-01 12:00:00' }) // newest, on page 3
  const { fetchJson, calls } = fakeSearch(all)
  const run = await findLatestRun({ fetchJson, project: 'OLS' })
  assert.deepEqual(run, { id: 900, title: LATEST_RUN_TITLE })
  assert.equal(calls.length, 3)
  for (const c of calls) {
    assert.match(c, /^\/run\/OLS\?search=Automation%20Testing&limit=100&offset=\d+$/)
  }
})

test('K2: none found -> null after one page', async () => {
  const { fetchJson, calls } = fakeSearch([{ id: 3, title: 'latest e2e automation testing', end_time: 'x' }])
  assert.equal(await findLatestRun({ fetchJson, project: 'Pyrite' }), null)
  assert.equal(calls.length, 1)
  assert.match(calls[0], /^\/run\/Pyrite\?/)
})

test('K4 (review M3): status false, wrong shapes and a missing count throw (no link, never a guess)', async () => {
  for (const body of [
    { status: false, errorMessage: 'nope' },
    {},
    { status: true },
    { status: true, result: { total: 1, entities: 'Latest E2E Automation Testing' } },
    { status: true, result: { total: 1, entities: { id: 3 } } },
    { status: true, result: { entities: [{ id: 3, title: LATEST_RUN_TITLE }] } },
  ]) {
    await assert.rejects(findLatestRun({ fetchJson: fakeSearch([], { body }).fetchJson, project: 'OLS' }), /Latest run/, JSON.stringify(body))
  }
  await assert.rejects(findLatestRun({ fetchJson: async () => { throw new Error('Qase HTTP 503') }, project: 'OLS' }), /503/)
  await assert.rejects(findLatestRun({ fetchJson: async () => ({}), project: 'CBMS' }), /project/)
})

// ma-tab-same-layout M3 (owner 5 Dec 2026): the MA tab has the latest-run slot, so MA is an allowed project
test('ma-tab-same-layout M3: MA run link and search are allowed', async () => {
  assert.equal(latestRunUrl('MA', 3), 'https://app.qase.io/run/MA/dashboard/3')
  const run = await findLatestRun({ fetchJson: async () => ({ status: true, result: { total: 0, entities: [] } }), project: 'MA' })
  assert.equal(run, null)
})
