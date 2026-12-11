// Done-ticket figure — spec docs/sdd/automate-all-wording W6 (was e2e-only R11–R13); e2e-only R15–R18 for the reads.
// Shared by functions/api/pyrite-tickets.js and functions/api/ols-tickets.js; no Node-only imports (bundled by Pages).

import { automatedJql } from './pyrite-tickets-core.mjs'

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
 * automate-all-wording W6 (owner 4 Dec 2026, replaces e2e-only R11–R13): every case is automated, isE2E Yes or No.
 * done = every Done key of the scope filter (done-tickets-all-scope D1, owner 5 Dec 2026; was: only keys with a linked case);
 * withAutomatedCase = Done keys with at least one automated linked case. A key with no linked case is not automated (D3).
 * isE2E is not read here; unclassified stays in the payload as 0 so the page's shape check is unchanged.
 */
export function ticketFigure({ doneKeys, cases, project, isAutomated }) {
  const per = new Map()
  for (const c of cases) {
    for (const k of ticketKeysOf(c, project)) per.set(k, per.get(k) || isAutomated(c))
  }
  const scope = [...new Set(doneKeys)]
  const done = scope.length // D1
  const automatedKeys = scope.filter(k => per.get(k) === true) // D2, D3
  automatedKeys.sort(byNumber)
  const withAutomatedCase = automatedKeys.length
  return { done, withAutomatedCase, percent: done ? Math.round((withAutomatedCase / done) * 1000) / 10 : 0, unclassified: 0, doneInScope: scope.length, automatedKeys }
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

/**
 * automate-all-wording W7 (owner 4 Dec 2026 "แก้ filter jira มาด้วย"): the card's "tickets with an automated case" filter holds
 * exactly the card's numerator keys (inside the scope filter), and its name never says E2E. Pyrite 24026 and OLS 23932.
 * Writes only when the JQL or the name differs; any failed read or write throws (no number, R17).
 */
export const filterNameWithoutE2E = name => String(name).replace(/\s*\bE2E\b\s*/g, ' ').replace(/\s{2,}/g, ' ').trim()
export async function syncAutomatedFilter(fetchFn, auth, filterId, allFilterId, keys) {
  const url = JIRA + 'filter/' + filterId
  const cur = await fetchFn(url, { headers: { Authorization: auth, Accept: 'application/json' } })
  if (!cur.ok) throw new Error('Jira filter HTTP ' + cur.status)
  const f = await cur.json()
  const jql = automatedJql(allFilterId, keys), name = filterNameWithoutE2E(f.name)
  if (f.jql === jql && f.name === name) return
  const put = await fetchFn(url, {
    method: 'PUT',
    headers: { Authorization: auth, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ name, jql }),
  })
  if (!put.ok) throw new Error('Jira filter update HTTP ' + put.status)
}
