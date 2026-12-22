// Spec docs/sdd/pyrite-latest-any-run P1, P3: the Pyrite tab's words follow the any-run rule; OLS and MA keep theirs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const evalTpl = (src, scope) => new Function(...Object.keys(scope), `return (${src})`)(...Object.values(scope))

test('P3: the latest line names run, title and result time for any-run; the completed-run wording stays for the others', () => {
  const src = /const runLine = run && run\.title\s*\?([\s\S]*?)\/\/ pyrite-latest-any-run P3/.exec(html)[1]
  const line = run => evalTpl(src, { run, escapeHtml, runLabel: t => t, fmt: x => `<${x}>` })
  assert.equal(line({ id: 2072, title: 'W4 PYR-1064 post-merge', completedAt: 'T1' }), 'W4 PYR-1064 post-merge (run 2072) · ผลล่าสุดเมื่อ <T1>')
  assert.equal(line({ title: 'Latest Automation Testing', completedAt: 'T2' }), 'Latest Automation Testing · เสร็จเมื่อ <T2>')
})

test('P1: the PASSED card says "newest result, any run" on the any-run tab only', () => {
  const src = /<div class="card-label">PASSED<\/div>[\s\S]*?<div class="card-sub">\$\{([\s\S]*?)\}<\/div>/.exec(html)?.[1]
  assert.ok(src, 'PASSED caption depends on the result source')
  assert.equal(evalTpl(src, { d: { resultSource: 'any-run' } }), 'newest result passed (any run)')
  assert.equal(evalTpl(src, { d: { resultSource: 'latest-run' } }), 'latest run result passed')
})
