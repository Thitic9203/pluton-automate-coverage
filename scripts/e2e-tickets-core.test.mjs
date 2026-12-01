// Tests for lib/e2e-tickets-core.mjs — spec docs/sdd/e2e-only R11–R13, R17, R18.
// Run: node --test scripts/*.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ticketKeysOf, e2eTicketFigure, qaseCases, jiraFilterKeys } from '../lib/e2e-tickets-core.mjs'
import { e2eOf } from '../public/ma-progress-core.mjs'

const kase = (id, tags, e2e, extra = {}) => ({
  id, tags: tags.map(title => ({ title })),
  custom_fields: [...(e2e === undefined ? [] : [{ id: 57, value: e2e }]), ...(extra.f97 ? [{ id: 97, value: '2' }] : [])],
})

test('R11: tag keys — Pyrite reads PYR-n and the old NCBS-n as PYR-n; other tags ignored', () => {
  assert.deepEqual(ticketKeysOf(kase(1, ['NCBS-158', 'AC_01', 'PYR-7', 'lot1'], '1'), 'Pyrite').sort(), ['PYR-158', 'PYR-7'])
  assert.deepEqual(ticketKeysOf(kase(2, ['OLS-22', 'OLS-23', 'NCBS-1'], '1'), 'OLS'), ['OLS-22', 'OLS-23'])
  assert.deepEqual(ticketKeysOf(kase(3, ['PYR-5'], '1'), 'OLS'), [])
  assert.deepEqual(ticketKeysOf({ id: 4 }, 'Pyrite'), [])
})

test('R11–R13: denominator = Done tickets with a Yes case; numerator = automated Yes case; unclassified apart', () => {
  const cases = [
    kase(1, ['PYR-1'], '1'), kase(2, ['PYR-1'], '2'), // PYR-1: Yes, not automated -> done only
    kase(3, ['PYR-2'], '1'), kase(4, ['NCBS-2'], '2'), // PYR-2: Yes automated (id 3) -> done + automated
    kase(5, ['PYR-3'], '2'), kase(6, ['PYR-3'], '2'), // PYR-3: all No (one automated) -> out
    kase(7, ['PYR-4'], undefined), kase(8, ['PYR-4'], '2'), // PYR-4: no Yes, one unclassified -> unclassified
    kase(9, ['PYR-5'], '1'), // PYR-5: Yes automated but not Done -> out
    kase(10, ['PYR-6'], ''), // PYR-6: empty value = unclassified
  ]
  const automated = new Set([3, 5, 9])
  const f = e2eTicketFigure({ doneKeys: ['PYR-1', 'PYR-2', 'PYR-3', 'PYR-4', 'PYR-6', 'PYR-8'], cases, project: 'Pyrite', isAutomated: c => automated.has(c.id) })
  assert.deepEqual([f.done, f.withAutomatedCase, f.percent, f.unclassified, f.doneInScope], [2, 1, 50, 2, 6])
  assert.deepEqual(f.automatedKeys, ['PYR-2'])
})

test('R12: a ticket whose only automated case is No does not count as automated', () => {
  const f = e2eTicketFigure({ doneKeys: ['OLS-9'], cases: [kase(1, ['OLS-9'], '1'), kase(2, ['OLS-9'], '2', { f97: 1 })], project: 'OLS',
    isAutomated: c => c.custom_fields.some(x => x.id === 97 && x.value === '2') })
  assert.deepEqual([f.done, f.withAutomatedCase, f.percent], [1, 0, 0])
})

test('R11: no Done ticket with a Yes case -> 0 of 0 at 0%, duplicates in the Jira list counted once', () => {
  const f = e2eTicketFigure({ doneKeys: ['OLS-1', 'OLS-1'], cases: [kase(1, ['OLS-1'], '2')], project: 'OLS', isAutomated: () => true })
  assert.deepEqual([f.done, f.withAutomatedCase, f.percent, f.unclassified, f.doneInScope], [0, 0, 0, 0, 1])
})

test('R17: an unknown IsE2E value fails the figure (no number)', () => {
  assert.throws(() => e2eTicketFigure({ doneKeys: ['OLS-1'], cases: [kase(1, ['OLS-1'], '7')], project: 'OLS', isAutomated: () => false }), /IsE2E value "7"/)
})

test('e2e-only R1 (OCR Low on #49): a padded or numeric IsE2E value is read as its option', () => {
  assert.equal(e2eOf(kase(1, [], ' 1 ')), 'yes')
  assert.equal(e2eOf(kase(2, [], ' 2')), 'no')
  assert.equal(e2eOf(kase(3, [], 1)), 'yes')
  assert.equal(e2eOf(kase(4, [], '   ')), 'unclassified')
  assert.equal(e2eOf(kase(5, [], null)), 'unclassified')
})

const qaseMock = (total, failAt = null) => {
  const calls = []
  const fn = async (url, init) => {
    calls.push({ url, token: init.headers.Token })
    const u = new URL(url), offset = Number(u.searchParams.get('offset'))
    if (offset === failAt) return new Response('{}', { status: 503 })
    const n = Math.max(0, Math.min(100, total - offset))
    return new Response(JSON.stringify({ status: true, result: { total, filtered: total, entities: [...Array(n)].map((_, i) => ({ id: offset + i + 1 })) } }))
  }
  return { fn, calls }
}

test('R15/R18: qaseCases reads every page (100 each, ceil(total/100) calls) with the token header', async () => {
  const { fn, calls } = qaseMock(250)
  const cases = await qaseCases(fn, 'tok', 'Pyrite')
  assert.equal(cases.length, 250)
  assert.deepEqual(cases.map(c => c.id).slice(0, 3), [1, 2, 3])
  assert.equal(calls.length, 3)
  assert.ok(calls.every(c => c.token === 'tok' && c.url.startsWith('https://api.qase.io/v1/case/Pyrite?limit=100&offset=')))
})

test('R17: one failed Qase page rejects (fail closed)', async () => {
  await assert.rejects(qaseCases(qaseMock(250, 200).fn, 'tok', 'OLS'), /Qase OLS cases HTTP 503/)
})

test('R16: jiraFilterKeys pages with nextPageToken and returns every key', async () => {
  const bodies = []
  const fn = async (url, init) => {
    const b = JSON.parse(init.body); bodies.push(b)
    return new Response(JSON.stringify(b.nextPageToken ? { issues: [{ key: 'OLS-3' }] } : { issues: [{ key: 'OLS-1' }, { key: 'OLS-2' }], nextPageToken: 't2' }))
  }
  assert.deepEqual(await jiraFilterKeys(fn, 'Basic x', 23931), ['OLS-1', 'OLS-2', 'OLS-3'])
  assert.equal(bodies[0].jql, 'filter = 23931')
  await assert.rejects(jiraFilterKeys(async () => new Response('', { status: 401 }), 'Basic x', 1), /Jira search HTTP 401/)
})
