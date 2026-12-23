// Spec docs/sdd/live-qase-tabs R14 — screenshot baselines of both tabs at 390 / 900 / 1440 px.
// Firebase is stubbed (signed-in team member), Qase answers from fixed fixtures, motion is off.
const { test, expect } = require('@playwright/test')

const APP = 'export const initializeApp = () => ({})'
const AUTH = `
export const getAuth = () => ({})
export class GoogleAuthProvider { setCustomParameters() {} }
export const signInWithPopup = async () => ({})
export const signOut = async () => {}
export const setPersistence = async () => {}
export const browserLocalPersistence = {}
export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb({ email: 'thitichaya@skilllane.com' }), 0); return () => {} }`

// live-qase-tabs R3a: an automated fixture case also carries Automation Status (custom field 97) = Automated
const kase = (id, suite_id, automation, type) => ({ id, suite_id, automation, custom_fields: [...(type ? [{ id: 4, value: String(type) }] : []), ...(automation === 2 ? [{ id: 97, value: '2' }] : [])] })
// spec docs/sdd/e2e-only R1, R3: OLS / Pyrite fixtures carry IsE2E (field 57): the last two cases are No and unclassified
const isE2E = (c, i, all) => i === all.length - 1 ? c : { ...c, custom_fields: [...c.custom_fields, { id: 57, value: i === all.length - 2 ? '2' : '1' }] }
// visual-suite-repair V1 (automate-yes-only R4, R6): a Manual case (field 97) with a reason line leaves every count and is listed in the table
const manual = (id, suite_id, title, reason) => ({ id, suite_id, title, automation: 0, description: reason ? `Manual (2026-12-16): ${reason}` : '', custom_fields: reason ? [{ id: 97, value: '1' }] : [] })
const LONG_TITLE = 'Upload_certificate_pdf_through_the_native_file_dialog_of_the_operating_system'
const MANUAL_ROWS = { // what the table must show, in order (R5b: by reason, then id)
  ma: [],
  ols: [['OLS-121', LONG_TITLE, 'Fixture suite', 'กล่องเลือกไฟล์ของระบบปฏิบัติการ'], ['OLS-120', 'Scan QR code with the mobile camera', 'Fixture suite', 'ใช้กล้องของเครื่องจริง']],
  pyrite: [['PYRITE-220', 'Pay by QR', 'Fixture suite', 'ต้องใช้แอปธนาคาร']],
}
const DATA = {
  MA: {
    suites: [{ id: 1, title: 'MICA1', parent_id: null }, { id: 2, title: 'EVMS', parent_id: null }],
    // ma-tab-same-layout M1, M2: MA reads field 97 and field 57 like OLS / Pyrite; 14 automated, IsE2E on all but the last
    cases: [...Array(20)].map((_, i) => kase(i + 1, i % 2 ? 2 : 1, i < 14 ? 2 : 0, (i % 4) + 1)).map(isE2E),
    runs: [{ id: 2, title: 'Fixture run', start_time: '2026-10-28T12:00:00+07:00', end_time: '2026-10-28T12:30:00+07:00', cases: [1, 2, 3, 4, 5, 6, 7] }],
    results: { 2: [1, 2, 3, 4, 5, 6].map(id => ({ case_id: id, status: 'passed' })).concat([{ case_id: 7, status: 'failed' }]) },
  },
  OLS: {
    suites: [{ id: 9, title: 'Fixture suite', parent_id: null }],
    cases: [...Array(12)].map((_, i) => kase(100 + i, 9, i < 8 ? 2 : 0, i % 3 ? (i % 4) + 1 : null)).map(isE2E)
      .concat(manual(120, 9, 'Scan QR code with the mobile camera', 'ใช้กล้องของเครื่องจริง'), manual(121, 9, LONG_TITLE, 'กล่องเลือกไฟล์ของระบบปฏิบัติการ')),
    runs: [{ id: 8, title: 'Fixture OLS run', start_time: '2026-10-28T10:00:00+07:00', end_time: '2026-10-28T10:40:00+07:00', cases: [100, 101, 102, 103, 104, 105] }],
    // qase-latest-run-link K3: two exact titles (newest id 31 wins) and one near title that must be ignored
    latestRuns: [{ id: 17, title: 'Latest E2E Automation Testing' }, { id: 40, title: 'Latest E2E Automation Testing (copy)' }, { id: 31, title: 'Latest E2E Automation Testing' }],
    results: { 8: [{ case_id: 100, status: 'passed' }, { case_id: 101, status: 'passed' }, { case_id: 102, status: 'failed' }, { case_id: 103, status: 'skipped' }, { case_id: 104, status: 'passed' }, { case_id: 105, status: 'blocked' }] },
  },
  Pyrite: { // spec docs/sdd/pyrite-tab-pluton R10
    suites: [{ id: 5, title: 'Fixture suite', parent_id: null }],
    cases: [...Array(10)].map((_, i) => kase(200 + i, 5, 0, i < 6 ? (i % 4) + 1 : null)).map(isE2E)
      .concat(manual(220, 5, 'Pay by QR', null)), // automate-yes-only R1: out of the counts because the manual list names it
    runs: [{ id: 9, title: 'Latest Automation Testing', // qase-latest-run-link K7 + automate-all-wording W4: the run the Pyrite tab counts (new title)
       start_time: '2026-11-28T10:00:00+07:00', end_time: '2026-11-28T10:20:00+07:00', cases: [200, 201, 202, 203] }],
    // K4: the run-search answer is mocked on its own (not derived from runs) so the matrix keeps one empty-state tab
    latestRuns: [{ id: 6, title: 'latest e2e automation testing' }],
    results: { 9: [{ case_id: 200, status: 'passed' }, { case_id: 201, status: 'passed' }, { case_id: 202, status: 'failed' }, { case_id: 203, status: 'blocked' }] },
  },
}
const page = (all, u) => {
  const limit = Number(u.searchParams.get('limit') || 100), offset = Number(u.searchParams.get('offset') || 0)
  return { status: true, result: { total: all.length, entities: all.slice(offset, offset + limit) } }
}

const fs = require('fs'), path = require('path')
const FONT_DIR = path.join(__dirname, 'fonts')
const FONT_CSS = fs.readFileSync(path.join(FONT_DIR, 'fonts.css'), 'utf8')
const JSDELIVR_VENDOR = { // K8: owner-approved one-time download 1 Dec 2026, files as jsDelivr served them
  '/npm/chart.js@4.4.1/auto/+esm': 'chart.js-4.4.1-auto-esm.js',
  '/npm/@kurkle/color@0.3.2/+esm': 'kurkle-color-0.3.2-esm.js',
}
// opts.search(route, url): answers the Latest-run search instead of the fixture; opts.settle=false skips the network-idle wait
async function open(pageObj, view, opts = {}) {
  // fixed wall clock: the ticket card's 2 h staleness check and the pill time must not depend on when tests run
  await pageObj.clock.setFixedTime(new Date('2026-10-28T16:00:00.000Z'))
  await pageObj.route('https://www.gstatic.com/firebasejs/**/firebase-app.js', r => r.fulfill({ contentType: 'text/javascript', body: APP }))
  await pageObj.route('https://www.gstatic.com/firebasejs/**/firebase-auth.js', r => r.fulfill({ contentType: 'text/javascript', body: AUTH }))
  // spec docs/sdd/e2e-only R13, R14, R16: OLS figure from /api/ols-tickets, with unclassified tickets so that line renders
  await pageObj.route('**/api/ols-tickets', r => r.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ measuredAt: '2026-10-28T15:31:20.353Z', done: 120, withAutomatedCase: 30, percent: 25, unclassified: 42, doneInScope: 684, filters: { automated: 23932, all: 23931 } }) }))
  await pageObj.route('**/api/pyrite-automated', r => r.fulfill({ contentType: 'application/json', // pyrite-automation-only R2
    body: JSON.stringify({ measuredAt: '2026-11-28T15:00:00.000Z', caseIds: [200, 201, 202, 203, 204] }) }))
  await pageObj.route('**/api/pyrite-tickets', r => r.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ measuredAt: '2026-10-28T15:40:00.000Z', done: 3, withAutomatedCase: 2, percent: 66.7, unclassified: 0, doneInScope: 33, filters: { automated: 24026, all: 24025 } }) }))
  // automate-yes-only R1, R6: the manual list is read on the Pyrite tab only; its reason is used when the case has no reason line
  await pageObj.route('**/api/manual-cases', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({
    generatedAt: '2026-12-16T09:18:40.173Z', cases: [{ project: 'PYR', caseId: 'PYRITE-220', title: 'Pay by QR', reason: 'ต้องใช้แอปธนาคาร' }] }) }))
  await pageObj.route('**/api/qase/**', r => {
    const u = new URL(r.request().url())
    const [, , , kind, project] = u.pathname.split('/')
    const d = DATA[project]
    const body = kind === 'suite' ? page(d.suites, u) : kind === 'case' ? page(d.cases, u)
      : kind === 'run' && u.searchParams.has('search') ? (opts.search ? null : page(d.latestRuns || [], u)) // qase-latest-run-link K2
      : kind === 'run' ? page(d.runs, u)
      : kind === 'result' ? page(d.results[u.searchParams.get('run')] || [], u) : { status: false }
    if (body === null) return opts.search(r, u)
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  // qase-latest-run-link K8 (pluton-ai-agent qase-latest-run L13): Chart.js (same version the page imports) and its one import
  // are served from tests/visual/vendor; any other jsdelivr request is aborted, so no shot waits on the CDN
  await pageObj.route('https://cdn.jsdelivr.net/**', r => {
    const file = JSDELIVR_VENDOR[new URL(r.request().url()).pathname]
    return file ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, 'vendor', file)) }) : r.abort()
  })
  // visual-flake R3: GSAP is a no-op under reduced motion (index.html motion guard), so it is not fetched from the CDN
  await pageObj.route('https://cdnjs.cloudflare.com/ajax/libs/gsap/**', r => r.fulfill({ contentType: 'text/javascript', body: '' }))
  // visual-flake R5: Chart.js draws only the hidden overview donut; no CDN fetch may hold the page's load event
  await pageObj.route('https://cdn.jsdelivr.net/npm/chart.js@*/**', r => r.fulfill({ contentType: 'text/javascript', body: 'export default class Chart { destroy() {} }' }))
  // spec docs/sdd/visual-flake R1 (rev 2): web fonts come from tests/visual/fonts, never the network
  await pageObj.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: FONT_CSS }))
  await pageObj.route('https://fonts.gstatic.com/**', r => {
    const file = path.join(FONT_DIR, new URL(r.request().url()).pathname.slice(1).replace(/\//g, '_'))
    return fs.existsSync(file) ? r.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(file) }) : r.abort()
  })
  await pageObj.goto('/')
  if (view !== 'ma') await pageObj.locator(`.tab[data-view="${view}"]`).click()
  await expect(pageObj.locator('#live-sub')).toHaveText('Refreshes each time you open this tab')
  if (opts.settle === false) return
  // rule 21: never shoot before every web font face in use has finished loading
  await pageObj.waitForLoadState('networkidle')
  await pageObj.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.fonts].filter(f => f.status === 'loading').map(f => f.loaded))
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  await expect.poll(() => pageObj.evaluate(() => document.fonts.status)).toBe('loaded')
}

for (const theme of ['light', 'dark']) {
  for (const width of [390, 900, 1440]) {
    for (const view of ['ma', 'ols', 'pyrite']) {
      test(`${view} @ ${width}px · ${theme}`, async ({ page: p }) => {
        await p.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
        await p.setViewportSize({ width, height: 900 })
        await open(p, view)
        expect(await p.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(theme)
        await expect(p.locator('#theme-btn')).toHaveAttribute('aria-pressed', String(theme === 'dark'))
        // freeze the two wall-clock texts so their width cannot move anything (no masks needed)
        await p.evaluate(() => {
          document.getElementById('last-updated').textContent = 'Updated Date: 28/Oct/2026 12:00 PM'
          document.querySelector('.ols-note dd').textContent = '28/Oct/2026 12:00 PM'
        })
        expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        // spec docs/sdd/e2e-only R3–R5 + ma-tab-same-layout M3, M4 (supersedes R7): criterion text and counts on every tab
        const crit = p.locator('.e2e-card')
        {
          await expect(crit).toContainText('ประเภทเคส (isE2E)') // automate-all-wording W5
          await expect(crit).toContainText('Automate ทุกเคส')
          await expect(crit).toContainText('ISTQB')
          await expect(crit).toContainText('API อย่างเดียว')
          await expect(crit).toContainText('isE2E: Yes|No — เหตุผล')
          await expect(crit.locator('.e2e-fig')).toHaveCount(2) // owner 2 Dec 2026: No and project-total figures removed
          await expect(crit.locator('.e2e-wait')).toHaveText('1')
          await expect(p.locator('.ols-note')).toContainText(view === 'ma' ? 'every case of project MA' : 'every case of the project')
          await expect(p.locator('.ols-cards .card').first()).toContainText(view === 'ols' ? '12' : view === 'ma' ? '20' : '10')
          await expect(p.locator('.ae-card')).toContainText(`Automate · ${view === 'ma' ? 'MA' : view === 'ols' ? 'OLS' : 'Pyrite'}`)
          // automate-all-wording W6: the ticket card counts any linked case, never an E2E-only scope; no unclassified-ticket line
          const card = p.locator('.chart-card', { hasText: 'Done tickets with an automated case' })
          if (view === 'ma') { await expect(card).toHaveCount(0); await expect(p.locator('#content')).not.toContainText('Jira filter') } // M3
          else {
            await expect(card).toContainText('Counts every Done ticket in the Jira scope')
            await expect(card).not.toContainText('ยังไม่จัดประเภท')
          }
          // W1: no E2E-scope wording anywhere on the tab
          await expect(p.locator('#content')).not.toContainText(/Automate E2E|Latest E2E|automated E2E case|เกณฑ์คัดเลือกเคส E2E/)
          // rule 19: no clipped text in the new card
          expect(await crit.evaluate(el => [...el.querySelectorAll('dt, dd, li, p, h3')].filter(n => n.scrollWidth > n.clientWidth + 1).length)).toBe(0)
        }
        // spec docs/sdd/qase-latest-run-link K1, K4, K5: OLS links the newest exact-title run; Pyrite shows the empty state
        const link = p.locator('.latest-run-link'), slot = p.locator('[data-latest-slot]'), note = p.locator('[data-latest-note]')
        {
          await expect(slot).toHaveCount(1)
          expect(await slot.evaluate(el => getComputedStyle(el).minHeight)).toBe('44px')
          if (view === 'ols') {
            await expect(link).toHaveCount(1)
            await expect(link).toHaveText('Latest Automation Testing ↗') // automate-all-wording W4 (fixture still uses the legacy title)
            await expect(link).toHaveAttribute('href', 'https://app.qase.io/run/OLS/dashboard/31')
            await expect(link).toHaveAttribute('target', '_blank')
            await expect(link).toHaveAttribute('rel', /noopener/)
            expect(await link.evaluate(el => getComputedStyle(el).minHeight)).toBe('44px')
            expect(await link.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
            await expect(note).toHaveText('run 31 in Qase OLS')
          } else {
            await expect(link).toHaveCount(0)
            await expect(note).toHaveText('ยังไม่มี Latest run')
          }
        }
        // automate-yes-only R5b, R5c, R5d, R6: one Manual table on every tab, its count at the right, 44 px controls, no page overflow
        {
          const rows = MANUAL_ROWS[view], mc = p.locator('.mc-card')
          await expect(mc).toHaveCount(1)
          await expect(mc.locator('.mcx-title')).toContainText('Manual Test Cases Excluded from Automation Coverage')
          await expect(mc.locator('.mc-count')).toHaveText(rows.length === 1 ? '1 Case' : `${rows.length} Cases`)
          expect(await mc.locator('.mcx-title').evaluate(el => { // R5d: the count never overlaps the title text
            const t = document.createRange(); t.selectNodeContents(el.firstChild)
            const c = el.querySelector('.mc-count').getBoundingClientRect()
            return [...t.getClientRects()].every(x => x.right <= c.left + 0.5) && c.right <= el.getBoundingClientRect().right + 0.5
          })).toBe(true)
          if (!rows.length) await expect(mc.locator('.mc-empty')).toHaveText('No manual test cases.')
          else {
            await expect(mc.locator('thead th')).toHaveText(['Case ID', 'Test Case', 'Module', 'Reason'])
            expect(await mc.locator('tbody tr').evaluateAll(trs => trs.map(tr => [...tr.cells].map(td => td.textContent)))).toEqual(rows)
            await expect(mc.locator('tbody a').first()).toHaveAttribute('href', `https://app.qase.io/case/${rows[0][0]}`)
            await expect(mc.locator('.mcx-nav')).toContainText('Page 1 of 1')
            await mc.locator('[data-mc-menu]').click()
            await expect(mc.locator('.mcx-list li')).toHaveText(['25', '50', '75', '100'])
            const box = await mc.locator('.mcx-nav button, .mcx-list li').evaluateAll(els => els.map(el => { const b = el.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), el.tagName] }))
            expect(box.filter(([w, h, tag]) => h < 44 || (tag === 'BUTTON' && w < 44))).toEqual([])
            await p.keyboard.press('Escape')
            await expect(mc.locator('.mcx-list')).toBeHidden()
            await p.evaluate(() => document.activeElement.blur())
          }
          expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        }
        // spec docs/sdd/ui-scale-70 R1: whole page at 70%; R3: #app still fills the window height
        expect(await p.evaluate(() => getComputedStyle(document.body).zoom)).toBe('0.7')
        const appH = await p.evaluate(() => document.getElementById('app').getBoundingClientRect().height)
        expect(appH).toBeGreaterThanOrEqual(899)
        // fullPage sizes the shot in unzoomed px under CSS zoom (900 px wide page -> 1286 px shot, unstable pixels
        // beyond the rendered area), so grow the viewport to the real document height and shoot the viewport.
        // visual-suite-repair V3: html is height:100%, so its box is always the viewport; scrollHeight is the page. Checks above may have scrolled.
        const docH = await p.evaluate(() => { window.scrollTo(0, 0); return document.documentElement.scrollHeight })
        await p.setViewportSize({ width, height: Math.max(900, docH) })
        await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
        expect(await p.evaluate(() => [window.scrollY, document.documentElement.scrollHeight - window.innerHeight])).toEqual([0, 0]) // V3: the whole page is in the shot
        await expect(p).toHaveScreenshot(`${view}-${width}-${theme}.png`)
        await p.addScriptTag({ path: path.join(__dirname, 'vendor', 'axe-4.9.1.min.js') }) // visual-flake R4: no network
        const v = await p.evaluate(async () => (await window.axe.run(document.getElementById('app'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations.map(x => x.id + ':' + x.nodes.map(n => n.target.join(' ')).join('|')))
        expect(v).toEqual([])
      })
    }
  }
}

test('theme toggle: choice beats the system and survives reload', async ({ page: p }) => {
  await p.emulateMedia({ colorScheme: 'light' })
  await open(p, 'ma')
  await p.locator('#theme-btn').click()
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(p.locator('#theme-btn')).toHaveAttribute('aria-pressed', 'true')
  await p.reload()
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark')
})

// qase-latest-run-link K5: repaints replace the slot, never add a second link; empty and filled slots are the same height
test('latest run link: one link after 3 renders, reserved slot height equal in both states', async ({ page: p }) => {
  await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await p.setViewportSize({ width: 390, height: 900 })
  await open(p, 'ols')
  const slotH = () => p.locator('[data-latest-slot]').evaluate(el => el.getBoundingClientRect().height)
  const filled = await slotH()
  for (let i = 0; i < 2; i++) {
    await p.locator('.tab[data-view="pyrite"]').click()
    await expect(p.locator('[data-latest-note]')).toHaveText('ยังไม่มี Latest run')
    await p.evaluate(() => document.fonts.ready)
    expect(await slotH()).toBe(filled)
    await p.locator('.tab[data-view="ols"]').click()
    await expect(p.locator('[data-latest-note]')).toHaveText('run 31 in Qase OLS')
  }
  await expect(p.locator('#live-sub')).toHaveText('Refreshes each time you open this tab')
  await expect(p.locator('.latest-run-link')).toHaveCount(1)
  await expect(p.locator('[data-latest-slot]')).toHaveCount(1)
  await expect(p.locator('[data-latest-note]')).toHaveCount(1)
})

// qase-latest-run-link K4 (review M3): every failed lookup shows no link and says so; never stuck on "checking Qase…"
const FAILS = {
  'HTTP 503': (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"status":false}' }),
  'HTTP 429': (r) => r.fulfill({ status: 429, headers: { 'Retry-After': '1' }, contentType: 'application/json', body: '{"status":false}' }),
  'status false': (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: false, errorMessage: 'Project not found' }) }),
  'wrong shape': (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: true, result: { total: 1, entities: 'Latest E2E Automation Testing' } }) }),
}
for (const [name, answer] of Object.entries(FAILS)) {
  test(`latest run lookup fails (${name}): no link, notes say it could not read`, async ({ page: p }) => {
    await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await p.setViewportSize({ width: 1440, height: 900 })
    await open(p, 'ols', { search: answer, settle: false })
    const note = p.locator('[data-latest-note]')
    await expect(note).toHaveText(/^could not read from Qase \(.+\) — no link shown$/, { timeout: 15000 })
    await expect(p.locator('.latest-run-link')).toHaveCount(0)
    await expect(p.locator('[data-latest-slot]')).toHaveCount(1)
    expect(await p.locator('[data-latest-slot]').evaluate(el => getComputedStyle(el).minHeight)).toBe('44px')
  })
}

test('latest run lookup: a link from an earlier open never survives a failed lookup', async ({ page: p }) => {
  let fail = false
  const search = (r, u) => fail ? FAILS['HTTP 503'](r)
    : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: true, result: { total: 1, filtered: 1, entities: [{ id: 31, title: 'Latest E2E Automation Testing', end_time: '2026-10-28 10:00:00' }] } }) })
  await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await p.setViewportSize({ width: 1440, height: 900 })
  await open(p, 'ols', { search, settle: false })
  await expect(p.locator('.latest-run-link')).toHaveAttribute('href', 'https://app.qase.io/run/OLS/dashboard/31')
  fail = true
  await p.locator('.tab[data-view="pyrite"]').click()
  await p.locator('.tab[data-view="ols"]').click()
  await expect(p.locator('.latest-run-link')).toHaveCount(0) // the cached repaint starts from "checking", not the old link
  await expect(p.locator('[data-latest-note]')).toHaveText(/^could not read from Qase \(Qase HTTP 503\)/, { timeout: 15000 })
  await expect(p.locator('.latest-run-link')).toHaveCount(0)
})

// review M2 (tab-load-5s R7): the numbers never wait for the lookup; the link fills the reserved slot later, nothing moves
test('latest run lookup: a slow answer does not hold the numbers, then fills in place', async ({ page: p }) => {
  let release
  const held = new Promise(r => { release = r })
  const search = async r => { await held; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: true, result: { total: 1, filtered: 1, entities: [{ id: 31, title: 'Latest E2E Automation Testing', end_time: '2026-10-28 10:00:00' }] } }) }) }
  await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await p.setViewportSize({ width: 1440, height: 900 })
  await open(p, 'ols', { search, settle: false }) // returns once the live numbers are painted
  await expect(p.locator('.ols-cards .card').first()).toContainText('12')
  await expect(p.locator('[data-latest-note]')).toHaveText('checking Qase…')
  await expect(p.locator('.latest-run-link')).toHaveCount(0)
  const before = await p.locator('.ols-cards').evaluate(el => el.getBoundingClientRect().top)
  release()
  await expect(p.locator('.latest-run-link')).toHaveCount(1)
  await expect(p.locator('[data-latest-note]')).toHaveText('run 31 in Qase OLS')
  expect(await p.locator('.ols-cards').evaluate(el => el.getBoundingClientRect().top)).toBe(before)
})
