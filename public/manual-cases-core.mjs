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

// automate-yes-only R5, R6 (owner 16 Dec 2026): one Manual table for MA, OLS and Pyrite from the tab's live Qase read. Rows:
// [{ id, code, title, module, reason }]. Header pinned (CSS .mcx-scroll thead th sticky), 25 a page, 25/50/75/100, prev / next.
export const MANUAL_PAGE_SIZES = [25, 50, 75, 100]
export function manualSection(rows, { page = 1, size = 25 } = {}) {
  const list = Array.isArray(rows) ? rows : []
  const head = '<h3 class="mcx-title">เคส Manual <b class="mc-count">' + list.length + '</b></h3>' +
    '<p class="mcx-note">เคสในตารางนี้เป็นเคส Manual (ทำเป็น automate ไม่ได้หรือรันบน DEV ไม่ได้) และไม่ถูกนับรวมในสถิติข้างต้น</p>'
  if (!list.length) return '<section class="chart-card mc-card mcx" lang="th" data-manual-table>' + head + '<p class="mc-empty">ไม่มีเคส Manual</p></section>'
  const sz = MANUAL_PAGE_SIZES.includes(Number(size)) ? Number(size) : 25
  const pages = Math.max(1, Math.ceil(list.length / sz))
  const pg = Math.min(Math.max(1, Number(page) || 1), pages)
  const shown = list.slice((pg - 1) * sz, pg * sz)
  const link = r => `https://app.qase.io/case/${encodeURIComponent(r.code)}-${Number(r.id)}`
  const body = shown.map(r => `<tr data-row><td class="mc-id"><a href="${esc(link(r))}" target="_blank" rel="noopener">${esc(r.code)}-${Number(r.id)}</a></td><td>${esc(r.title)}</td><td>${esc(r.module)}</td><td>${esc(r.reason)}</td></tr>`).join('')
  // global UI rule: no native <select> (mobile); the page size is a group of toggle buttons
  const opts = MANUAL_PAGE_SIZES.map(n => `<button type="button" data-mc-size="${n}" aria-pressed="${n === sz}">${n}</button>`).join('')
  const nav = `<div class="mcx-nav"><span class="mcx-sizes" role="group" aria-label="จำนวนรายการต่อหน้า">แสดง ${opts} รายการ</span>` +
    `<button type="button" data-mc-page="${pg - 1}"${pg <= 1 ? ' disabled' : ''}>ก่อนหน้า</button><span>หน้า ${pg} / ${pages}</span>` +
    `<button type="button" data-mc-page="${pg + 1}"${pg >= pages ? ' disabled' : ''}>ถัดไป</button></div>`
  return '<section class="chart-card mc-card mcx" lang="th" data-manual-table>' + head +
    '<div class="mc-scroll mcx-scroll" tabindex="0" role="region" aria-label="เคส Manual"><table class="mc-table"><thead><tr>' +
    '<th scope="col">ID</th><th scope="col">ชื่อเคส</th><th scope="col">โมดูล</th><th scope="col">เหตุผล</th></tr></thead><tbody>' + body + '</tbody></table></div>' + nav + '</section>'
}

// automate-yes-only R1, R4: pyriteManualIds lives in ma-progress-core.mjs (the board parity sandbox imports only that module)
export { pyriteManualIds, pyriteManualReasons } from './ma-progress-core.mjs'
