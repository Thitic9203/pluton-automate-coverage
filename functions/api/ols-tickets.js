// OLS Done-ticket figure, E2E only, live — spec docs/sdd/e2e-only R11–R14, R16–R18.
// Secrets (Pages, set by the owner): JIRA_BASIC = "email:token", QASE_API_TOKEN. Reads filter 23931, never writes a filter:
// 23931 / 23932 stay owned by the ols-qa-e2e publisher (ols-tickets-publish R7).
import { e2eTicketFigure, qaseCases, jiraFilterKeys } from '../../lib/e2e-tickets-core.mjs'

const ALL_FILTER = 23931 // Done in-scope OLS tickets (kept by the ols-qa-e2e publisher)
const AUTOMATED_FILTER = 23932 // linked on the card only
const AUTOMATION_STATUS_FIELD = 97 // live-qase-tabs R3a: "2" = Automated
const EDGE_TTL = 300 // R16: edge-cached 5 min

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
})
const automated = c => (c.custom_fields || []).some(f => Number(f.id) === AUTOMATION_STATUS_FIELD && String(f.value) === '2')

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
  try { // R17: any failed read or unknown IsE2E value -> no number
    const [doneKeys, cases] = await Promise.all([
      jiraFilterKeys(fetch, 'Basic ' + btoa(env.JIRA_BASIC), ALL_FILTER),
      qaseCases(fetch, env.QASE_API_TOKEN, 'OLS'),
    ])
    fig = e2eTicketFigure({ doneKeys, cases, project: 'OLS', isAutomated: automated })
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
