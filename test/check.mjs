import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))
const patch = read(pkg.dsh.bundle.patch)
assert.ok(patch.includes(`name: '${pkg.name}'`))
assert.ok(read(pkg.exports['./client']).includes(`id: '${pkg.name}'`))
assert.match(read(pkg.exports['./icon']), /<svg\b/)
for (const lang of ['en', 'zh']) {
  const { meta } = JSON.parse(read(pkg.exports['./locale/*.json'].replace('*', lang)))
  assert.ok(meta.title?.trim() && meta.description?.trim())
}
