// Pyrite Done-ticket figure, live — spec docs/sdd/automate-all-wording W6, W7 (every case, any isE2E); pyrite-tab-pluton R4, R9;
// e2e-only R15, R17, R18 for the reads. Secrets (Pages, set by the owner): JIRA_BASIC = "email:token", QASE_API_TOKEN.
import { ticketFigure, qaseCases, jiraFilterKeys, syncAutomatedFilter } from '../../lib/e2e-tickets-core.mjs'
import { automationStatusAutomated } from '../../public/ma-progress-core.mjs' // W6: field 97, the same reader as the tab

const ALL_FILTER = 24025 // "Pyrite Automate · Done tickets (board scope)" = filter 24024
const AUTOMATED_FILTER = 24026 // "Pyrite Automate · Done tickets with an automated case", rewritten here (R4d)
const EDGE_TTL = 300 // R4: edge-cached 5 min

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
})

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, { status: false, errorMessage: 'Method not allowed' }, { Allow: 'GET, HEAD' }) // R4e
  }
  const cache = caches.default
  const cacheKey = new Request(new URL(request.url).origin + '/api/pyrite-tickets', { method: 'GET' })
  const hit = await cache.match(cacheKey)
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

  if (!env.JIRA_BASIC || !env.QASE_API_TOKEN) {
    return json(500, { status: false, errorMessage: 'Not configured: JIRA_BASIC and QASE_API_TOKEN secrets must be set' })
  }
  const auth = 'Basic ' + btoa(env.JIRA_BASIC)
  let fig
  try { // e2e-only R17: any failed read -> no number
    const [doneKeys, cases] = await Promise.all([
      jiraFilterKeys(fetch, auth, ALL_FILTER), qaseCases(fetch, env.QASE_API_TOKEN, 'Pyrite'),
    ])
    fig = ticketFigure({ doneKeys, cases, project: 'Pyrite', isAutomated: automationStatusAutomated })
    await syncAutomatedFilter(fetch, auth, AUTOMATED_FILTER, ALL_FILTER, fig.automatedKeys) // R4d: filter 24026 always equals the card's numerator
  } catch (e) {
    return json(502, { status: false, errorMessage: String(e.message || e) })
  }
  const body = JSON.stringify({
    measuredAt: new Date().toISOString(),
    done: fig.done, withAutomatedCase: fig.withAutomatedCase, percent: fig.percent,
    unclassified: fig.unclassified, doneInScope: fig.doneInScope,
    filters: { automated: AUTOMATED_FILTER, all: ALL_FILTER },
  })
  context.waitUntil(cache.put(cacheKey, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${EDGE_TTL}` } })))
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
