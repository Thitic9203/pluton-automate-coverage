// OLS Done-ticket figure, live — spec docs/sdd/automate-all-wording W6, W7 (every case, any isE2E); e2e-only R14, R16–R18 for the reads.
// Secrets (Pages, set by the owner): JIRA_BASIC = "email:token", QASE_API_TOKEN. Reads filter 23931 (owned by the ols-qa-automate
// publisher, ols-tickets-publish R7); writes filter 23932 = the card numerator (W7, replaces the publisher for 23932).
import { ticketFigure, qaseCases, jiraFilterKeys, syncAutomatedFilter } from '../../lib/e2e-tickets-core.mjs'
import { automationStatusAutomated } from '../../public/ma-progress-core.mjs' // live-qase-tabs R3a: field 97 = Automated, same reader as the tab

const ALL_FILTER = 23931 // Done in-scope OLS tickets (kept by the ols-qa-e2e publisher)
const AUTOMATED_FILTER = 23932 // W7: rewritten here to the card numerator
const EDGE_TTL = 300 // R16: edge-cached 5 min

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
})

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, { status: false, errorMessage: 'Method not allowed' }, { Allow: 'GET, HEAD' })
  }
  const cache = caches.default
  const cacheKey = new Request(new URL(request.url).origin + '/api/ols-tickets', { method: 'GET' })
  const hit = await cache.match(cacheKey)
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

  if (!env.JIRA_BASIC || !env.QASE_API_TOKEN) {
    return json(500, { status: false, errorMessage: 'Not configured: JIRA_BASIC and QASE_API_TOKEN secrets must be set' })
  }
  let fig
  try { // R17: any failed read -> no number
    const auth = 'Basic ' + btoa(env.JIRA_BASIC)
    const [doneKeys, cases] = await Promise.all([
      jiraFilterKeys(fetch, auth, ALL_FILTER),
      qaseCases(fetch, env.QASE_API_TOKEN, 'OLS'),
    ])
    fig = ticketFigure({ doneKeys, cases, project: 'OLS', isAutomated: automationStatusAutomated })
    await syncAutomatedFilter(fetch, auth, AUTOMATED_FILTER, ALL_FILTER, fig.automatedKeys)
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
