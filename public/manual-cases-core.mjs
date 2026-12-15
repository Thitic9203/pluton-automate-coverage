// Manual-case list section — pluton-ai-agent docs/sdd/every-case-automate R20a (c), task T23.
// File shape (stable): { generatedAt, source, cases: [{ project: 'OLS'|'PYR', caseId, title, reason, file?, line? }] }.
// Pure functions, no Node-only imports: served as-is to the browser and imported by scripts/manual-cases.test.mjs.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])


export const manualCasesValid = d => Boolean(d) && typeof d.generatedAt === 'string' && typeof d.source === 'string'
  && Array.isArray(d.cases) && d.cases.every(c => c && typeof c.caseId !== 'undefined' && typeof c.title === 'string' && typeof c.reason === 'string')

// `project` = 'OLS' | 'PYR' | undefined (undefined = every project). A closed <details>: the section is collapsed by default.
export function manualCasesSection(data, project, formatTime = s => s) {
  const rows = data.cases.filter(c => !project || c.project === project)
  const body = rows.length
    ? `<div class="mc-scroll" tabindex="0" role="region" aria-label="Manual cases"><table class="mc-table"><thead><tr><th scope="col">Case</th><th scope="col">Title</th><th scope="col">Reason</th></tr></thead><tbody>${
      rows.map(c => `<tr><td class="mc-id">${esc(c.project ? c.project + '-' : '')}${esc(c.caseId)}</td><td>${esc(c.title)}</td><td>${esc(c.reason)}</td></tr>`).join('')
    }</tbody></table></div>`
    : '<p class="mc-empty">ไม่มีเคส Manual</p>'
  return `<details class="chart-card mc-card" lang="th"><summary class="mc-sum"><span>เคส Manual</span> <b class="mc-count">${rows.length}</b></summary>${body}<p class="mc-meta">สร้างเมื่อ ${esc(formatTime(data.generatedAt))} · ที่มา ${esc(data.source)}</p></details>`
}

export const manualCasesUnavailable = msg => `<details class="chart-card mc-card" lang="th"><summary class="mc-sum"><span>เคส Manual</span> <b class="mc-count">–</b></summary><p class="mc-empty">ยังอ่านรายการไม่ได้ (${esc(msg)})</p></details>`

/** automate-yes-only R1, R4: the Qase ids of the list's Pyrite rows (`PYRITE-<id>`); OLS rows name no Qase id. */
export function pyriteManualIds(data) {
  const out = new Set()
  for (const c of (data && data.cases) || []) {
    const m = /^PYRITE-(\d+)$/.exec(String(c.caseId || ''))
    if (m) out.add(Number(m[1]))
  }
  return out
}
