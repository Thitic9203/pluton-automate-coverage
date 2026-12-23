// Counting rules for the MA tab — spec docs/sdd/ma-tabs R5–R7, R19, R23–R25.
// Shared by the page (public/index.html, live in the browser) and scripts/build-ma-progress.mjs.
// No Node-only imports: this file is served as-is to the browser.
const PROJECT = 'MA'
const SYSTEMS = ['MICA1', 'EVMS', 'ELMS', 'CBMS'] // display order; keys in the JSON
const AUTOMATED = 2 // Qase case.automation: 0 not automated, 1 to be automated, 2 automated
const PAGE = 100
const MAX_IN_FLIGHT = 8 // R38: Qase allows 50 requests per 10 s; the page also runs the old tab's loader
const MAX_IN_FLIGHT_INCREMENTAL = 16 // tab-load-incremental I11 (owner 23 Dec 2026): a load that reads only changed results is about 24 requests

const norm = s => String(s || '').replace(/\s+/g, '').toUpperCase()
const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : 0)
// R30: /run?status=complete already filters; Qase reports a finished run with failures as status 3 ("failed").
const isComplete = r => Boolean(r.end_time)

// R25: first page tells the total; the remaining pages go out together and land in offset order.
// `info.total` receives the project-wide total; `width` is how many pages of this list are asked for at once.
async function fetchAll(fetchJson, path, info = {}, width = MAX_IN_FLIGHT) {
  const sep = path.includes('?') ? '&' : '?'
  const page = async offset => {
    const body = await fetchJson(`${path}${sep}limit=${PAGE}&offset=${offset}`)
    if (!body || body.status === false || !body.result) throw new Error(`Qase ${path.split('?')[0]}: unexpected response`)
    return body.result
  }
  const first = await page(0)
  const out = [...(first.entities || [])]
  info.total = first.total
  const total = first.filtered ?? first.total ?? out.length // tab-load-5s R1: on /result?run=X "total" is project-wide
  if (!out.length || out.length >= total) return out
  const offsets = []
  for (let o = PAGE; o < total; o += PAGE) offsets.push(o)
  const pages = new Array(offsets.length)
  let next = 0
  const worker = async () => {
    while (next < offsets.length) { const i = next++; pages[i] = await page(offsets[i]) }
  }
  await Promise.all(Array.from({ length: Math.min(width, offsets.length) }, worker))
  for (const r of pages) out.push(...(r.entities || []))
  return out
}

// tab-load-5s R4: at most `cap.max` calls of fetchJson running at once (I11: the cap can drop mid-load); the rest wait in arrival order.
function limited(fetchJson, cap) {
  let active = 0
  const queue = []
  const pump = () => { while (active < cap.max && queue.length) queue.shift()() }
  return path => new Promise((resolve, reject) => {
    queue.push(() => {
      active++
      Promise.resolve().then(() => fetchJson(path)).then(resolve, reject).finally(() => { active--; pump() })
    })
    pump()
  })
}

/** Pure builder: fetchJson(path) → parsed Qase v1 JSON. Returns the ma-progress object (R8). */
export async function buildMaProgress({ fetchJson, now = new Date() }) {
  const suites = await fetchAll(fetchJson, `/suite/${PROJECT}`)
  const cases = await fetchAll(fetchJson, `/case/${PROJECT}`)
  const runs = (await fetchAll(fetchJson, `/run/${PROJECT}?status=complete&include=cases`)).filter(isComplete)

  const children = new Map()
  for (const s of suites) {
    const p = s.parent_id || 0
    if (!children.has(p)) children.set(p, [])
    children.get(p).push(s.id)
  }
  const tree = rootId => {
    const ids = new Set(), stack = [rootId]
    while (stack.length) { const id = stack.pop(); ids.add(id); stack.push(...(children.get(id) || [])) }
    return ids
  }

  // Latest first: end time, then id (R7).
  runs.sort((a, b) => String(b.end_time || '').localeCompare(String(a.end_time || '')) || b.id - a.id)
  const resultsCache = new Map()
  const resultsOf = async runId => {
    if (!resultsCache.has(runId)) resultsCache.set(runId, await fetchAll(fetchJson, `/result/${PROJECT}?run=${runId}`))
    return resultsCache.get(runId)
  }

  const systems = {}
  for (const key of SYSTEMS) {
    const suite = suites.find(s => !s.parent_id && norm(s.title) === key)
    if (!suite) continue // R8: absent
    const ids = tree(suite.id)
    const own = cases.filter(c => ids.has(c.suite_id))
    const ownIds = new Set(own.map(c => c.id))
    const totalCases = own.length // R19: every case in the suite tree, whatever its automation value
    const totalAutomated = own.filter(c => c.automation === AUTOMATED).length
    if (totalAutomated > totalCases) throw new Error(`${key}: automated ${totalAutomated} > cases ${totalCases}`) // R19 guard → R9

    let run = null
    const latest = runs.find(r => (r.cases || []).some(id => ownIds.has(id)))
    if (latest) {
      const inRun = (latest.cases || []).filter(id => ownIds.has(id))
      const last = new Map()
      for (const res of await resultsOf(latest.id)) {
        if (!ownIds.has(res.case_id)) continue
        const prev = last.get(res.case_id)
        if (!prev || String(res.end_time || '') >= String(prev.end_time || '')) last.set(res.case_id, res)
      }
      const n = inRun.length
      const passed = inRun.filter(id => String(last.get(id)?.status || '').toLowerCase() === 'passed').length
      const notPassed = n - passed
      run = {
        title: latest.title, completedAt: latest.end_time, cases: n, passed, notPassed,
        passedPercent: pct(passed, n), notPassedPercent: pct(notPassed, n),
      }
    }
    systems[key] = { suite: suite.title, totalCases, totalAutomated, run }
  }
  return { measuredAt: now.toISOString(), project: PROJECT, systems }
}

// R28: a page that fails with 5xx or a network error is tried again, at most twice; 4xx fails at once.
// live-qase-tabs R12: 429 (Qase rate limit) waits Retry-After, else 2/4/6 s, at most 3 more tries.
export function retryable(fetchJson, delayMs = 800) {
  return async path => {
    for (let attempt = 0; ; attempt++) {
      try { return await fetchJson(path) } catch (e) {
        if (e.status === 429) {
          if (attempt >= 3) throw e
          const wait = Number(e.retryAfter) > 0 ? Number(e.retryAfter) * 1000 : 2000 * (attempt + 1)
          await new Promise(r => setTimeout(r, wait))
          continue
        }
        const transient = e.status === undefined || e.status >= 500
        if (!transient || attempt >= 2) throw e
        await new Promise(r => setTimeout(r, delayMs * (attempt + 1)))
      }
    }
  }
}

const TYPE_OPTIONS = { 1: 'happyPath', 2: 'failureScenario', 3: 'edgeCase', 4: 'exceptionalCase' }
const TYPE_ORDER = ['happyPath', 'failureScenario', 'edgeCase', 'exceptionalCase', 'empty']
const TYPE_FIELD_ID = 4

// Largest-remainder shares in tenths of a percent so the rows add to exactly 100.0 (OLS R19).
function shares(totals, sum) {
  const raw = totals.map(t => (sum ? (t * 1000) / sum : 0))
  const tenths = raw.map(Math.floor)
  let left = sum ? 1000 - tenths.reduce((a, b) => a + b, 0) : 0
  raw.map((v, i) => [v - tenths[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (left > 0) { tenths[i]++; left-- } })
  return tenths.map(t => t / 10)
}

/** R31–R36: every case of project MA counted together, in the OLS card vocabulary. */
export function buildMaOverview({ fetchJson, now = new Date() }) {
  // ma-tab-same-layout M1, M2 (owner 5 Dec 2026): same field-97 automated + field-57 isE2E six numbers as OLS and Pyrite
  // ma-every-suite E1, E2 (owner 5 Dec 2026 "นับทุก suite"): every suite of MA, so the total equals the Qase repository
  return buildManualAware({ fetchJson, now, project: PROJECT, code: 'MA' }) // automate-yes-only R6
}

/** Spec live-qase-tabs: every case in Qase project OLS. */
// live-qase-tabs R3a: OLS "automated" = custom field 97 "Automation Status" is "2" (Automated).
const AUTOMATION_STATUS_FIELD = 97
// script-prep-flow R8a, R17 (pluton-ai-agent): 97 is a multiselect — read it as a list; automated = any entry is 2 (OLS and Pyrite).
export const automationStatusAutomated = c => (c.custom_fields || []).some(f => Number(f.id) === AUTOMATION_STATUS_FIELD && f.value != null &&
  (Array.isArray(f.value) ? f.value : String(f.value).split(',')).some(v => String(v).trim() === '2'))
// automate-yes-only R4 (owner 16 Dec 2026): field 97 Manual (`1`), same multiselect reading as automationStatusAutomated.
export const automationStatusManual = c => (c.custom_fields || []).some(f => Number(f.id) === AUTOMATION_STATUS_FIELD && f.value != null &&
  (Array.isArray(f.value) ? f.value : String(f.value).split(',')).some(v => String(v).trim() === '1'))
// R4, R5: the `Manual (<kind>): <reason>` line of a case description, short: cut before " · ", file references in brackets dropped.
export function manualReasonOf(c) {
  const m = /^Manual \([^)]*\):\s*(.+)$/m.exec(String((c && c.description) || ''))
  if (!m) return null
  const short = m[1].split(' · ')[0].replace(/\s*\([^()]*\.(?:ts|tsx|js|mjs|json|md)\b[^()]*\)/g, '').trim()
  return short || null
}

// automate-yes-only R4-R6: one rule for MA, OLS and Pyrite. A case leaves every count when field 97 is Manual and it has a reason line,
// or (Pyrite) it is on the manual list (`listed`: Map id -> reason, or Set). Returns the overview plus `manualExcluded` and `manualCases`.
async function buildManualAware({ fetchJson, now, project, code, listed = null, runFilter = null, resultSource = 'latest-run', results = null }) {
  const rows = []
  const excludeIf = c => {
    const own = automationStatusManual(c) ? manualReasonOf(c) : null
    const onList = listed ? listed.has(Number(c.id)) : false
    if (!own && !onList) return false
    const listReason = onList && listed instanceof Map ? String(listed.get(Number(c.id)) || '') : ''
    rows.push({ id: Number(c.id), title: String(c.title || ''), suiteId: c.suite_id, reason: own || listReason || '—' })
    return true
  }
  const suiteBox = project === PROJECT ? null : {} // tab-load-incremental I10, I14: OLS and Pyrite read the suites beside the cases
  const o = await buildOverview({ fetchJson, now, project, runFilter, automatedIf: automationStatusAutomated, e2eOnly: true, excludeIf, resultSource, results, suiteBox })
  let suites = new Map((suiteBox && suiteBox.list || []).map(x => [x.id, String(x.title || '')]))
  if (rows.length && !suiteBox) {
    try { suites = new Map((await fetchAll(fetchJson, `/suite/${project}`)).map(x => [x.id, String(x.title || '')])) } catch { /* R5: module shows — */ } // silent-ok: R5, never fails the tab
  }
  const manualCases = rows.sort((a, b) => a.id - b.id).map(r => ({ id: r.id, code, title: r.title, module: suites.get(r.suiteId) || '—', reason: r.reason }))
  return { ...o, manualExcluded: manualCases.length, manualCases }
}

export async function buildOlsOverview({ fetchJson, now = new Date(), results = null }) {
  return buildManualAware({ fetchJson, now, project: 'OLS', code: 'OLS', results }) // automate-yes-only R4, R6
}

/** Spec pyrite-tab-pluton R2: every case in Qase project Pyrite. */
// pyrite-automation-only R1–R4: results only from automated runs. script-prep-flow R17 (pluton-ai-agent, owner 3 Dec 2026):
// "automated" = field 97 for both projects; the pyrite-qa-e2e test-title id list (/api/pyrite-automated) is no longer read.
// qase-latest-run-link K7 (pluton-ai-agent qase-latest-run L12): the automated run is the one recreated run titled exactly
// LATEST_RUN_TITLE (defined below, hoisted at call time); the old "Pyrite Automate ·" rounds are deleted by L8.
export async function buildPyriteOverview({ fetchJson, now = new Date(), manualIds = null, results = null }) {
  // automate-yes-only R1, R3: the manual list's PYRITE-<id> cases leave every count; no list read = count every case, manualExcluded null
  // R3: no list read = count every case (no exclusion at all), manualExcluded null; R6: with the list, the shared rule
  if (!manualIds) return { ...(await buildOverview({ fetchJson, now, project: 'Pyrite', automatedIf: automationStatusAutomated, e2eOnly: true, resultSource: 'any-run', results })), manualExcluded: null, manualCases: [] }
  return buildManualAware({ fetchJson, now, project: 'Pyrite', code: 'PYRITE', listed: manualIds, resultSource: 'any-run', results }) // pyrite-latest-any-run P1
}

// Spec e2e-only R1, R3, R6: Qase custom field 57 "IsE2E" (selectbox "1" Yes, "2" No); no entry or empty = unclassified.
const E2E_FIELD = 57
const E2E_VALUES = { 1: 'yes', 2: 'no' }
export function e2eOf(c) { // exported for lib/e2e-tickets-core.mjs (e2e-only R11, R17)
  const f = (c.custom_fields || []).find(x => Number(x.id) === E2E_FIELD)
  const raw = f && f.value !== '' && f.value != null ? String(f.value).trim() : ''
  if (!raw) return 'unclassified'
  if (!E2E_VALUES[raw]) throw new Error(`IsE2E value "${raw}" on case ${c.id} is not Yes (1) or No (2)`)
  return E2E_VALUES[raw]
}

// Spec live-qase-tabs R2–R4: each case takes its result from the newest completed run that lists it.
// tab-load-incremental I1, I12: `results` (public/result-store.mjs) reads only changed results; without it every result page is read.
async function buildOverview({ fetchJson: rawFetch, now, project, runFilter = null, automated = null, automatedIf = null, e2eOnly = false, exclude = null, excludeIf = null, resultSource = 'latest-run', results = null, suiteBox = null }) {
  const cap = { max: results && results.incremental ? MAX_IN_FLIGHT_INCREMENTAL : MAX_IN_FLIGHT } // I11
  const onFull = () => { cap.max = MAX_IN_FLIGHT }
  const fetchJson = limited(rawFetch, cap) // tab-load-5s R4: one in-flight cap for the whole tab load
  // pyrite-latest-any-run P2, P5: 'any-run' reads every run (titles) and Qase's project-wide result list beside the case pages
  const anyRun = resultSource === 'any-run'
  const read = (path, info) => fetchAll(fetchJson, path, info, cap.max)
  const runsRead = read(anyRun ? `/run/${project}` : `/run/${project}?status=complete&include=cases`)
  const [cases, allRuns, allResults, suiteList] = await Promise.all([ // tab-load-5s R2
    read(`/case/${project}`),
    runsRead,
    !anyRun ? null : results ? results.anyRun({ read, project, runs: runsRead, onFull }) : read(`/result/${project}`),
    suiteBox ? read(`/suite/${project}`).catch(() => null) : null, // silent-ok: automate-yes-only R5, the module shows a dash
  ])
  if (suiteBox) suiteBox.list = suiteList
  const runs = anyRun ? [] : allRuns.filter(r => isComplete(r) && (!runFilter || runFilter(r)))
  const automatedSet = automated ? await automated : null
  const isAutomated = c => automatedSet ? automatedSet.has(c.id) : automatedIf ? automatedIf(c) : c.automation === AUTOMATED

  // ma-every-suite E1: every tab counts every case of its project; automate-yes-only R1: except the listed Automate = No cases
  // automate-yes-only R4: `excludeIf` (a case predicate) drops the OLS field-97 Manual cases the same way
  const own = exclude || excludeIf ? cases.filter(c => !(exclude && exclude.has(Number(c.id))) && !(excludeIf && excludeIf(c))) : cases
  let e2e // OLS and Pyrite: the e2e block carries the six numbers; the status block counts every case (qase-latest-run L4, owner 4 Dec 2026)
  if (e2eOnly) {
    // script-prep-flow R17: six numbers over every case — all / Yes / No, each automated (field 97) vs not
    const six = { all: { automated: 0, not: 0 }, yes: { automated: 0, not: 0 }, no: { automated: 0, not: 0 } }
    e2e = { field: E2E_FIELD, yes: 0, no: 0, unclassified: 0, projectTotal: own.length, six }
    for (const c of own) {
      const v = e2eOf(c), a = automationStatusAutomated(c) ? 'automated' : 'not'
      e2e[v]++; six.all[a]++
      if (v !== 'unclassified') six[v][a]++
    }
  }
  const ownIds = new Set(own.map(c => c.id))

  // pyrite-latest-any-run P1, P2: each case takes the result with the newest end_time among ALL results of the project, any run;
  // an equal end_time keeps the later one of Qase's list (oldest first). Results of cases not in scope never reach `last`.
  const last = new Map()
  let latest = null, runsUsed = 0
  if (anyRun) {
    for (const res of allResults) {
      if (!ownIds.has(res.case_id)) continue
      const prev = last.get(res.case_id)
      if (!prev || String(res.end_time || '') >= String(prev.end_time || '')) last.set(res.case_id, res)
    }
    const runById = new Map(allRuns.map(r => [r.id, r]))
    const used = new Set()
    let newest = null
    const autoIds = new Set(own.filter(isAutomated).map(c => c.id)) // P3: "counted" = the result of an automated case
    for (const res of last.values()) {
      if (!autoIds.has(res.case_id)) continue
      used.add(res.run_id)
      // equal end_time in two runs: the higher run id, so the answer does not depend on the order the cases were read in (I6)
      const a = String(res.end_time || ''), b = newest ? String(newest.end_time || '') : ''
      if (!newest || a > b || (a === b && res.run_id >= newest.run_id)) newest = res
    }
    runsUsed = used.size
    if (newest) { // P3: the run of the newest counted result, with that result's own time
      const r = runById.get(newest.run_id)
      latest = { id: newest.run_id, title: r ? r.title : `run ${newest.run_id}`, start_time: r ? r.start_time || null : null, end_time: newest.end_time || null }
    }
  } else {
    runs.sort((a, b) => String(b.end_time || '').localeCompare(String(a.end_time || '')) || b.id - a.id)
    const pending = new Set()
    for (const r of runs) for (const id of r.cases || []) if (ownIds.has(id)) pending.add(id)
    // tab-load-5s R3: the R4 walk depends only on run.cases, so plan it first, then fetch the planned results together
    const plan = []
    for (const r of runs) {
      if (!pending.size) break // R4
      const mine = (r.cases || []).filter(id => pending.has(id))
      if (!mine.length) continue
      plan.push({ r, mine })
      for (const id of mine) pending.delete(id)
    }
    const planned = results
      ? await results.byRun({ read, project, plan: plan.map(({ r }) => r), list: runs, onFull }) // I3
      : await Promise.all(plan.map(({ r }) => read(`/result/${project}?run=${r.id}`)))
    latest = plan.length ? plan[0].r : null; runsUsed = plan.length
    plan.forEach(({ mine }, i) => { // newest first, as before
      const take = new Set(mine)
      for (const res of planned[i]) {
        if (!take.has(res.case_id)) continue
        const prev = last.get(res.case_id)
        if (!prev || String(res.end_time || '') >= String(prev.end_time || '')) last.set(res.case_id, res)
      }
    })
  }

  let passed = 0, waiting = 0, failed = 0, skipped = 0, notRun = 0
  const other = {}
  const statusOf = new Map()
  for (const c of own) {
    const res = last.get(c.id)
    // status-follows-automation S1 (owner 5 Dec 2026, replaces live-qase-tabs R3 result-first): not automated = to be automated, whatever a run holds
    if (!isAutomated(c)) { waiting++; statusOf.set(c.id, 'waiting'); continue }
    const st = String(res?.status || '').toLowerCase()
    if (!st) { notRun++; statusOf.set(c.id, 'notPassed') }
    else if (st === 'passed') { passed++; statusOf.set(c.id, 'passed') }
    else {
      statusOf.set(c.id, 'notPassed')
      if (st === 'failed') failed++
      else if (st === 'skipped') skipped++
      else other[st] = (other[st] || 0) + 1
    }
  }
  const total = own.length
  const notPassed = failed + skipped + notRun + Object.values(other).reduce((a, b) => a + b, 0)
  if (passed + notPassed + waiting !== total) throw new Error('status counts do not add up to the total')

  // R35: Qase custom field 4; one value per case; unknown value → no card, with the reason.
  const byType = Object.fromEntries(TYPE_ORDER.map(k => [k, { key: k, total: 0, passed: 0, notPassed: 0, waiting: 0 }]))
  let typesError = null
  for (const c of own) {
    const f = (c.custom_fields || []).find(x => Number(x.id) === TYPE_FIELD_ID)
    const raw = f && f.value !== '' && f.value != null ? String(f.value) : null
    let key = 'empty'
    if (raw !== null) {
      const parts = raw.split(',').map(x => x.trim())
      if (parts.length !== 1 || !TYPE_OPTIONS[parts[0]]) { typesError = `Test Case Type value "${raw}" is not one of 1–4`; break }
      key = TYPE_OPTIONS[parts[0]]
    }
    byType[key].total++; byType[key][statusOf.get(c.id)]++
  }
  let types = null
  if (!typesError) {
    const share = shares(TYPE_ORDER.map(k => byType[k].total), total)
    types = TYPE_ORDER.map((k, i) => ({ ...byType[k], sharePercent: share[i] }))
  }

  return {
    measuredAt: now.toISOString(), project, runsUsed, resultSource,
    cases: { total, passed, notPassed, waiting, passedPercent: pct(passed, total), notPassedPercent: pct(notPassed, total), waitingPercent: pct(waiting, total) },
    breakdown: { failed, skipped, notRun, other },
    types, typesError,
    ...(e2e ? { e2e } : {}),
    run: latest ? { ...(anyRun ? { id: latest.id } : {}), title: latest.title, startedAt: latest.start_time || null, completedAt: latest.end_time } : null,
  }
}

// R40: the Cloudflare → Qase hop is slow at random per request; a page still unanswered after `afterMs` is sent
// once more and the first success wins. Both failing rejects with the last error.
export function hedged(fetchJson, afterMs = 4000) {
  return path => new Promise((resolve, reject) => {
    let done = false, pending = 0, lastError = null, timer = null
    const attempt = () => {
      pending++
      fetchJson(path).then(v => {
        if (!done) { done = true; clearTimeout(timer); resolve(v) }
      }, e => {
        lastError = e
        if (--pending === 0 && !done && timer === 'fired') { done = true; reject(lastError) }
        else if (pending === 0 && !done && timer !== 'fired') { clearTimeout(timer); timer = 'fired'; attempt() }
      })
    }
    attempt()
    timer = setTimeout(() => { if (!done) { timer = 'fired'; attempt() } }, afterMs)
  })
}

// Spec docs/sdd/qase-latest-run-link K1, K3 (pluton-ai-agent docs/sdd/qase-latest-run L7): the one recreated run per
// project. Qase `search` is a substring match, so the exact title is checked here; several -> the newest (highest) id.
export const LATEST_RUN_TITLE = 'Latest Automation Testing'
// automate-all-wording W4: the run was titled 'Latest E2E Automation Testing' until 4 Dec 2026; read it until the next round recreates it.
export const LEGACY_RUN_TITLES = ['Latest E2E Automation Testing']
const LATEST_TITLES = new Set([LATEST_RUN_TITLE, ...LEGACY_RUN_TITLES])
export const isLatestRunTitle = t => LATEST_TITLES.has(t)
// Review L1: the newest COMPLETED exact-title run wins; the newest open one only when none is completed.
export function pickLatestRun(entities) {
  if (!Array.isArray(entities)) return null
  let done = null, open = null
  for (const r of entities) {
    if (!r || !isLatestRunTitle(r.title) || !Number.isInteger(r.id) || r.id <= 0) continue
    if (isComplete(r)) { if (!done || r.id > done.id) done = r } else if (!open || r.id > open.id) open = r
  }
  const best = done || open
  return best ? { id: best.id, title: best.title } : null
}
const LATEST_RUN_PROJECTS = new Set(['OLS', 'Pyrite', 'MA']) // ma-tab-same-layout M3: MA has the latest-run slot too
// K2 (review L2): page the run search until its count, so the newest id is never cut by a page size.
// K4 (review M3): a body that is not a Qase list answer throws; the caller shows no link and says it could not read.
export async function findLatestRun({ fetchJson, project }) {
  if (!LATEST_RUN_PROJECTS.has(project)) throw new Error('findLatestRun: bad project')
  const base = `/run/${project}?search=${encodeURIComponent('Automation Testing')}`
  const all = []
  for (let offset = 0; ; offset += PAGE) {
    const body = await fetchJson(`${base}&limit=${PAGE}&offset=${offset}`)
    const res = body && body.status !== false ? body.result : null
    const count = res ? res.filtered ?? res.total : undefined
    if (!res || !Array.isArray(res.entities) || !Number.isInteger(count)) throw new Error('Latest run: unexpected Qase answer')
    all.push(...res.entities)
    if (!res.entities.length || offset + PAGE >= count) break
  }
  return pickLatestRun(all)
}
export function latestRunUrl(project, id) {
  if (!LATEST_RUN_PROJECTS.has(project) || !Number.isInteger(id) || id <= 0) throw new Error('latestRunUrl: bad project or id')
  return `https://app.qase.io/run/${project}/dashboard/${id}`
}

/** automate-yes-only R1, R4: the Qase ids of the manual list's Pyrite rows (`PYRITE-<id>`); OLS rows name no Qase id. */
/** automate-yes-only R6: the Pyrite list rows as a Map Qase id -> reason (has/size work like the Set of pyriteManualIds). */
export function pyriteManualReasons(data) {
  const out = new Map()
  for (const c of (data && data.cases) || []) {
    const m = /^PYRITE-(\d+)$/.exec(String(c.caseId || ''))
    if (m) out.set(Number(m[1]), String(c.reason || ''))
  }
  return out
}

export function pyriteManualIds(data) {
  const out = new Set()
  for (const c of (data && data.cases) || []) {
    const m = /^PYRITE-(\d+)$/.exec(String(c.caseId || ''))
    if (m) out.add(Number(m[1]))
  }
  return out
}
