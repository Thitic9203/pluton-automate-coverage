// E2E ticket figure — spec docs/sdd/e2e-only R11–R13, R15–R18.
// Shared by functions/api/pyrite-tickets.js and functions/api/ols-tickets.js; no Node-only imports (bundled by Pages).
import { e2eOf } from '../public/ma-progress-core.mjs'

const JIRA = 'https://skilllane.atlassian.net/rest/api/3/'
const QASE = 'https://api.qase.io/v1'
const PAGE = 100
const QASE_IN_FLIGHT = 8 // Qase allows 50 requests per 10 s; leave room for viewers' tab loads
const PREFIX = { Pyrite: 'PYR', OLS: 'OLS' }
const ALIAS = { Pyrite: { NCBS: 'PYR' } } // Jira resolves NCBS-<n> to PYR-<n> (read 1 Dec 2026: NCBS-158 -> PYR-158)

/** R11: the Jira keys a case names in its Qase tags, for the project's own key prefix (aliases mapped). */
export function ticketKeysOf(c, project) {
  const keys = new Set()
  for (const t of c.tags || []) {
    const m = /^([A-Z][A-Z0-9]*)-(\d+)$/.exec(String((t && t.title) ?? t).trim())
    if (!m) continue
    const prefix = (ALIAS[project] && ALIAS[project][m[1]]) || m[1]
    if (prefix === PREFIX[project]) keys.add(`${prefix}-${Number(m[2])}`)
  }
  return [...keys]
}

const byNumber = (a, b) => Number(a.split('-')[1]) - Number(b.split('-')[1])

/**
 * R11–R13: done = Done keys with a Yes case; withAutomatedCase = those with an automated Yes case;
 * unclassified = Done keys with no Yes case and at least one unclassified case. An unknown IsE2E value throws (R17).
 */
export function e2eTicketFigure({ doneKeys, cases, project, isAutomated }) {
  const per = new Map()
  for (const c of cases) {
    const v = e2eOf(c)
    for (const k of ticketKeysOf(c, project)) {
      const t = per.get(k) || { yes: false, automated: false, unclassified: false }
      if (v === 'yes') { t.yes = true; if (isAutomated(c)) t.automated = true }
      else if (v === 'unclassified') t.unclassified = true
      per.set(k, t)
    }
  }
  const scope = [...new Set(doneKeys)]
  let done = 0, unclassified = 0
  const automatedKeys = []
  for (const k of scope) {
    const t = per.get(k)
    if (!t) continue
    if (t.yes) { done++; if (t.automated) automatedKeys.push(k) }
    else if (t.unclassified) unclassified++
  }
  automatedKeys.sort(byNumber)
  const withAutomatedCase = automatedKeys.length
  return { done, withAutomatedCase, percent: done ? Math.round((withAutomatedCase / done) * 1000) / 10 : 0, unclassified, doneInScope: scope.length, automatedKeys }
}

/** R15, R16, R18: every case of a Qase project, 100 per page, at most 8 pages in flight; any failed page rejects (R17). */
export async function qaseCases(fetchFn, token, project) {
  const get = async offset => {
    const r = await fetchFn(`${QASE}/case/${project}?limit=${PAGE}&offset=${offset}`, { headers: { Token: token, Accept: 'application/json' } })
    if (!r.ok) throw new Error(`Qase ${project} cases HTTP ${r.status}`)
    const j = await r.json()
    if (!j || j.status === false || !j.result || !Array.isArray(j.result.entities)) throw new Error(`Qase ${project} cases: unexpected response`)
    return j.result
  }
  const first = await get(0)
  const out = [...first.entities]
  const total = first.filtered ?? first.total ?? out.length
  const offsets = []
  for (let o = PAGE; o < total; o += PAGE) offsets.push(o)
  const pages = new Array(offsets.length)
  let next = 0
  const worker = async () => { while (next < offsets.length) { const i = next++; pages[i] = await get(offsets[i]) } }
  await Promise.all(Array.from({ length: Math.min(QASE_IN_FLIGHT, offsets.length) }, worker))
  for (const p of pages) out.push(...p.entities)
  return out
}

/** R16: every issue key of a Jira saved filter (enhanced search, nextPageToken paging). */
export async function jiraFilterKeys(fetchFn, auth, filterId) {
  const keys = []
  let nextPageToken
  do {
    const r = await fetchFn(JIRA + 'search/jql', {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jql: `filter = ${filterId}`, fields: ['key'], maxResults: 100, nextPageToken }),
    })
    if (!r.ok) throw new Error('Jira search HTTP ' + r.status)
    const j = await r.json()
    keys.push(...(j.issues || []).map(i => i.key))
    nextPageToken = j.nextPageToken
  } while (nextPageToken)
  return keys
}
