// Manual-case list, live — pluton-ai-agent docs/sdd/every-case-automate R20a (c), T23.
// The file lives in the private repo Thitic9203/pluton-ai-agent, so it is read server-side with the Pages secret GITHUB_TOKEN
// (read-only contents; set by the owner, never by the AI). No token or no access = 500/502 and the page shows "unavailable".
import { manualCasesValid } from '../../public/manual-cases-core.mjs'

const URL_ = 'https://api.github.com/repos/Thitic9203/pluton-ai-agent/contents/docs/automate/manual-cases.json?ref=main'
const EDGE_TTL = 300

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
})

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { status: false, errorMessage: 'Method not allowed' }, { Allow: 'GET, HEAD' })
  const cache = caches.default
  const cacheKey = new Request(new URL(request.url).origin + '/api/manual-cases', { method: 'GET' })
  const hit = await cache.match(cacheKey)
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
  if (!env.GITHUB_TOKEN) return json(500, { status: false, errorMessage: 'Not configured: GITHUB_TOKEN secret must be set' })
  let data
  try {
    const r = await fetch(URL_, { headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'pluton-automate-coverage' } })
    if (!r.ok) throw new Error('GitHub contents HTTP ' + r.status)
    data = JSON.parse(await r.text())
    if (!manualCasesValid(data)) throw new Error('unexpected shape')
  } catch (e) {
    return json(502, { status: false, errorMessage: String(e.message || e) })
  }
  const body = JSON.stringify(data)
  context.waitUntil(cache.put(cacheKey, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${EDGE_TTL}` } })))
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
