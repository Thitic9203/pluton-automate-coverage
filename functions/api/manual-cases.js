// Manual-case list — pluton-ai-agent docs/sdd/every-case-automate R20a (c), T23.
// Source: docs/automate/manual-cases.json of the private repo Thitic9203/pluton-ai-agent. Read live with the Pages secret GITHUB_TOKEN
// when it can read that repo; otherwise (no token, no access, any upstream error) the committed copy public/data/manual-cases.json is
// served (8 Dec 2026, owner "หาทางจนถึงที่สุด ทำมาให้ได้เอง ไม่รอเรา": no new token is set by the AI). Both go through the same shape check;
// nothing valid = 500/502 and the page shows "unavailable", never a number.
import { manualCasesValid } from '../../public/manual-cases-core.mjs'

const URL_ = 'https://api.github.com/repos/Thitic9203/pluton-ai-agent/contents/docs/automate/manual-cases.json?ref=main'
const COPY = '/data/manual-cases.json'
const EDGE_TTL = 300

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
})

async function live(env) {
  const r = await fetch(URL_, { headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github.raw+json', 'User-Agent': 'pluton-automate-coverage' } })
  if (!r.ok) throw new Error('GitHub contents HTTP ' + r.status)
  const data = JSON.parse(await r.text())
  if (!manualCasesValid(data)) throw new Error('unexpected shape')
  return data
}

async function copy(env, origin) {
  const r = await env.ASSETS.fetch(new Request(origin + COPY))
  if (!r.ok) throw new Error('committed copy HTTP ' + r.status)
  const data = JSON.parse(await r.text())
  if (!manualCasesValid(data)) throw new Error('committed copy: unexpected shape')
  return data
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { status: false, errorMessage: 'Method not allowed' }, { Allow: 'GET, HEAD' })
  const origin = new URL(request.url).origin
  const cache = caches.default
  const cacheKey = new Request(origin + '/api/manual-cases', { method: 'GET' })
  const hit = await cache.match(cacheKey)
  if (hit) return new Response(hit.body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
  if (!env.GITHUB_TOKEN && !env.ASSETS) return json(500, { status: false, errorMessage: 'Not configured: no GITHUB_TOKEN and no committed copy' })
  let data
  const errors = []
  if (env.GITHUB_TOKEN) { try { data = await live(env) } catch (e) { errors.push(String(e.message || e)) } }
  if (!data && env.ASSETS) { try { data = await copy(env, origin) } catch (e) { errors.push(String(e.message || e)) } }
  if (!data) return json(502, { status: false, errorMessage: errors.join('; ') })
  const body = JSON.stringify(data)
  context.waitUntil(cache.put(cacheKey, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${EDGE_TTL}` } })))
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
}
