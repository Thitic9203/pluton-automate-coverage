// Spec docs/sdd/qase-latest-run-link K3 (pluton-ai-agent docs/sdd/qase-latest-run L7): exact title, newest id, none.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LATEST_RUN_TITLE, pickLatestRun, latestRunUrl } from '../public/ma-progress-core.mjs'

test('K3: title constant is the L1 title', () => {
  assert.equal(LATEST_RUN_TITLE, 'Latest E2E Automation Testing')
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
  assert.throws(() => latestRunUrl('MA', 3))
})
