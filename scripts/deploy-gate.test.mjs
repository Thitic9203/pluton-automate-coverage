// Spec docs/sdd/visual-deploy-gate G1-G4: production deploy waits for the unit and the visual tests.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const yml = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8')
const job = name => { const m = new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z]+:\\n|$)`).exec(yml); assert.ok(m, `job ${name}`); return m[1] }

test('G1: deploy needs the unit and the visual job', () => {
  assert.match(job('deploy'), /needs: \[unit, visual\]/)
})
test('G2: the visual job runs the whole suite, only the pixel compare is off; nothing can make a red run pass', () => {
  const v = job('visual')
  assert.match(v, /-c playwright\.visual\.config\.cjs --ignore-snapshots/)
  assert.doesNotMatch(v, /--grep|-g |--retries|--update-snapshots|\|\| true/)
  assert.doesNotMatch(yml, /continue-on-error|always\(\)/)
})
test('G3: a pull request runs the tests and never deploys; only main deploys', () => {
  assert.match(yml, /\n  pull_request:\n/)
  assert.match(job('deploy'), /if: github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/)
  assert.doesNotMatch(job('unit') + job('visual'), /secrets\./)
})
test('G4: only the deploy job holds the production queue', () => {
  assert.match(job('deploy'), /concurrency:\n      group: deploy-production\n      cancel-in-progress: false/)
  assert.equal(yml.match(/deploy-production/g).length, 1)
})
