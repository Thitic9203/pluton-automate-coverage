// Result store of the OLS and Pyrite tabs — spec docs/sdd/tab-load-incremental. The browser keeps, per run, the newest result of each
// case, so a tab reads only what changed in Qase. ma-progress-core.mjs never imports this file (I12): the page passes the source in.
const VERSION = 1
const FULL_EVERY_MS = 24 * 3600 * 1000 // I5
const MAX_CHANGED = 8 // I5
const endOf = r => String(r.end_time || '')
const isObject = x => Boolean(x) && typeof x === 'object' && !Array.isArray(x)

// A run's results by status, without the zero and "untested" entries: the part of the run list that moves when a result is edited.
const statusCounts = counts => JSON.stringify(Object.entries(counts || {}).filter(([k, v]) => v && k !== 'untested').sort())
const signatureOf = run => JSON.stringify([run.status ?? null, run.end_time ?? null, statusCounts(run.stats && run.stats.statuses)])

function load(storage, key, now) {
  try {
    const s = JSON.parse(storage.getItem(key))
    const age = now.getTime() - Date.parse(s.fullAt)
    const ok = s.v === VERSION && isObject(s.runs) && typeof s.newest === 'string' && Number.isInteger(s.next) && age >= 0 && age <= FULL_EVERY_MS
      && Object.values(s.runs).every(r => isObject(r) && Number.isInteger(r.n) && isObject(r.c))
    return ok ? s : null
  } catch { return null } // I5, I8: an unreadable store is no store
}

/** Adds results to per-run groups { n, c: { caseId: [status, end_time, order] } }; equal end_time: the later in list order wins (P1). */
function fold(runs, rows) {
  for (const { r, order } of rows) {
    const g = runs[r.run_id] ||= { n: 0, c: {} }
    const prev = g.c[r.case_id]
    g.n++
    if (!prev || endOf(r) >= prev[1]) g.c[r.case_id] = [r.status, endOf(r), order]
  }
  return runs
}
const copy = runs => Object.fromEntries(Object.entries(runs).map(([id, g]) => [id, { ...g, c: { ...g.c } }]))
const ofRun = (list, id) => list.map(r => ({ ...r, run_id: id }))
const numbered = (list, from) => list.map((r, i) => ({ r, order: from + i }))
/** Groups back to a result list in Qase's order, one row per run and case: what buildOverview reads. */
const toList = runs => Object.entries(runs)
  .flatMap(([run, g]) => Object.entries(g.c).map(([id, [status, end_time, order]]) => ({ case_id: Number(id), run_id: Number(run), status, end_time, order })))
  .sort((a, b) => a.order - b.order)

// The order of a run read again is not comparable with the other runs, so an equal end_time for one case cannot be decided (P1).
function undecided(rereadLists, others) {
  const newest = new Map()
  for (const r of others) if (endOf(r) > (newest.get(r.case_id) ?? '')) newest.set(r.case_id, endOf(r))
  for (const list of rereadLists) {
    const mine = new Map()
    for (const r of list) if (endOf(r) > (mine.get(r.case_id) ?? '')) mine.set(r.case_id, endOf(r))
    for (const [id, end] of mine) {
      if (newest.get(id) === end) return true
      if (end > (newest.get(id) ?? '')) newest.set(id, end)
    }
  }
  return false
}

/**
 * The result source of one tab load. `read(path, info)` returns every row of a Qase list and sets info.total (project-wide).
 * `onFull()` tells the caller this load became a Full read. commit() saves the store; call it only after the load succeeded (I7).
 */
export function resultSource({ storage, key, now = new Date(), fresh = false }) {
  const store = fresh ? null : load(storage, key, now)
  let next = null // what commit() writes

  // I2: the signature is kept only when the run list agrees with the results read. Pages cached for up to 60 s can be of different age;
  // a run that disagrees gets no signature and is read again on the next open.
  function stage({ base, seen, list, newest, order, fullAt }) {
    const live = new Map(list.map(r => [r.id, r]))
    const runs = {}
    for (const [id, g] of Object.entries(base)) {
      const run = live.get(Number(id))
      if (!run) continue
      const counts = {}
      for (const [status] of Object.values(seen[id].c)) counts[status] = (counts[status] || 0) + 1
      runs[id] = { sig: statusCounts(counts) === statusCounts(run.stats && run.stats.statuses) ? signatureOf(run) : null, n: g.n, c: g.c }
    }
    next = { v: VERSION, fullAt, newest, next: order, runs }
  }

  async function readAll({ read, project, runs }) {
    const [list, all] = await Promise.all([runs, read(`/result/${project}`)])
    const rows = numbered(all, 0)
    const newest = all.reduce((m, r) => endOf(r) > m ? endOf(r) : m, '')
    const seen = fold({}, rows)
    // Results at the newest second are left out and read again next time, so a second result of that second is never missed.
    stage({ base: fold({}, rows.filter(x => endOf(x.r) < newest)), seen, list, newest, order: all.length, fullAt: now.toISOString() })
    return toList(seen)
  }

  /** I2, I4: null when the store cannot give the same answer as a Full read. */
  async function readChanged({ read, project, runs }) {
    const info = {}
    const from = store.newest.slice(0, 19).replace('T', ' ')
    const [list, delta] = await Promise.all([runs, read(`/result/${project}?from_end_time=${encodeURIComponent(from)}`, info)])
    const live = new Map(list.map(r => [String(r.id), signatureOf(r)]))
    const stored = Object.keys(store.runs).filter(id => live.has(id))
    const changed = stored.filter(id => store.runs[id].sig !== live.get(id))
    if (changed.length > MAX_CHANGED) return null
    const reread = await Promise.all(changed.map(async id => ofRun(await read(`/result/${project}?run=${id}`), Number(id))))
    const kept = Object.fromEntries(stored.filter(id => !changed.includes(id)).map(id => [id, store.runs[id]]))
    const added = delta.filter(r => endOf(r) >= store.newest && !changed.includes(String(r.run_id)))
    const count = Object.values(kept).reduce((n, g) => n + g.n, 0) + added.length + reread.reduce((n, l) => n + l.length, 0)
    if (count !== info.total || undecided(reread, [...toList(kept), ...added])) return null
    const rows = numbered([...reread.flat(), ...added], store.next)
    const newest = rows.reduce((m, x) => endOf(x.r) > m ? endOf(x.r) : m, store.newest)
    const seen = fold(copy(kept), rows)
    stage({ base: fold(copy(kept), rows.filter(x => endOf(x.r) < newest)), seen, list, newest, order: store.next + rows.length, fullAt: store.fullAt })
    return toList(seen)
  }

  return {
    incremental: Boolean(store),
    /** Every result of the project (Pyrite). `runs`: promise of the whole run list. */
    async anyRun(ctx) {
      const changed = store && store.newest ? await readChanged(ctx) : null
      if (changed) return changed
      ctx.onFull()
      return readAll(ctx)
    },
    /** I3: the results of the planned completed runs (OLS), in plan order. `list`: every completed run. */
    async byRun({ read, project, plan, list, onFull }) {
      const known = store ? store.runs : {}
      const same = r => known[r.id] && known[r.id].sig === signatureOf(r)
      if (plan.filter(r => !same(r)).length > MAX_CHANGED) onFull()
      const groups = await Promise.all(plan.map(async r => same(r) ? known[r.id] : fold({ [r.id]: { n: 0, c: {} } }, numbered(ofRun(await read(`/result/${project}?run=${r.id}`), r.id), 0))[r.id]))
      const base = Object.fromEntries(list.filter(same).map(r => [r.id, known[r.id]]))
      plan.forEach((r, i) => { base[r.id] = groups[i] })
      stage({ base, seen: base, list, newest: '', order: 0, fullAt: store ? store.fullAt : now.toISOString() })
      return plan.map((r, i) => toList({ [r.id]: groups[i] }))
    },
    commit() {
      if (!next) return
      try { storage.setItem(key, JSON.stringify(next)) } catch { /* I8: full or blocked storage; the next open does a Full read */ }
    },
  }
}
