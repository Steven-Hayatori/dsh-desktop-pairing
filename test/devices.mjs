import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { apply } from '../index.js'

// Evaluate only the pure policy functions from the standalone client artifact.
const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const start = source.indexOf('function deviceRules()')
const end = source.indexOf('const rules = deviceRules()')
assert.ok(start > 0 && end > start)
const rules = runInNewContext(source.slice(start, end) + '\ndeviceRules()', {}, { timeout: 1000 })
const now = 1800000000000
const day = 86400000
const label = (key) => key
assert.equal(rules.estimate(now, now, label), '30 days')
assert.equal(rules.estimate(now - 29.5 * day, now, label), '12 hours')
assert.equal(rules.estimate(now - 30 * day + 1, now, label), 'underHour')
assert.equal(rules.estimate(now - 30 * day, now, label), 'beyond')
assert.equal(rules.estimate(undefined, now, label), 'unknown')
assert.equal(rules.estimate(now + 1, now, label), 'unknown')

const row = (id) => ({ id, lastLoginAt: now, states: [] })
const data = {
  hostId: 'host',
  currentDeviceId: 'desktop',
  devices: [
    row('host'),
    row('desktop'),
    row('remote'),
    { ...row('pending'), states: [{ source: 'dsh/admission', status: 'pending' }] },
  ],
}
const target = { id: 'remote', owner: 'desktop', host: 'host', login: now }
assert.deepEqual(
  rules.directory(data).map((d) => d.id),
  ['remote'],
)
assert.ok(rules.matches(data, target))
for (const id of ['host', 'desktop', 'pending', 'removed']) {
  assert.ok(!rules.matches(data, { ...target, id }))
}
for (const change of [
  { currentDeviceId: null },
  { hostId: 'new' },
  { devices: [] },
  { devices: [{ ...row('remote'), lastLoginAt: now + 1 }] },
]) {
  assert.ok(!rules.matches({ ...data, ...change }, target))
}
const outcome = (status, ...states) =>
  rules.result(
    {
      ok: true,
      value: { status, deviceId: 'remote', issuers: states.map((state) => ({ state })) },
    },
    'remote',
  )
assert.equal(outcome('completed', 'revoked'), 'revoked')
assert.equal(outcome('failed', 'partial'), 'partial')
assert.equal(outcome('failed', 'failed'), 'revokeFailed')
assert.equal(outcome('completed'), 'revokeFailed')
assert.equal(rules.result({ ok: false, error: { code: 'device-hub/device-required' } }), 'unbound')

// No network connections, user credentials or real sign-outs in these tests.
delete process.env.DSH_PROFILE
const profileContext = { name: 'desktop' }
apply({ profileContext: { name: 'web' }, inject: () => assert.fail('web profile') })
let onUpgrade
let registered = 0,
  forwarded = 0
const owner = { principal: { kind: 'owner' }, signal: { aborted: false } }
const scope = {
  connection: { browserPeer: { ...owner } },
  webServer: { port: 12345 },
  on(event, handler) {
    assert.equal(event, 'webserver/upgrade')
    onUpgrade = handler
  },
  deviceHub: {
    lookup: (peer) => peer.bound,
    bindLogin(peer, login) {
      assert.equal(peer, owner)
      assert.equal(login.kind, 'desktop')
      registered++
    },
  },
}
const records = new Map()
const archive = new Map()
archive.put = archive.set.bind(archive)
let observe
scope.deviceHub.observeDirectory = (listener) => {
  observe = listener
  return () => {}
}
records.put = records.set.bind(records)
let aliasRoute
scope.effect = (setup) => setup()
scope.storageDomain = {
  async open({ name, tables }) {
    // Match DSH Storage UNIT_NAME_RE before allowing route registration.
    for (const unit of [name, ...Object.keys(tables)]) assert.match(unit, /^[a-z][a-z0-9_]*$/)
    return { table: (key) => (key === 'devices' ? archive : records) }
  },
}
scope.connection.fetch = {
  register: (route) => {
    aliasRoute = route
  },
}
scope.deviceHub.get = (id) => id === 'remote'
const tasks = []
apply({ profileContext, inject: (_, run) => tasks.push(run(scope)) })
await Promise.all(tasks)
const alias = (name, id = 'remote') =>
  aliasRoute.fetch(
    new Request('http://localhost' + aliasRoute.path, {
      method: name === undefined ? 'GET' : 'POST',
      headers: { 'X-DSH-Alias': '1' },
      body: name === undefined ? undefined : JSON.stringify({ id, name }),
    }),
  )
assert.equal((await alias('宿舍电脑')).status, 200)
assert.deepEqual(await (await alias()).json(), { remote: '宿舍电脑' })
assert.equal((await alias('X', 'missing')).status, 400)
assert.deepEqual(await (await alias('  ')).json(), {})
const id = 'aaaaaaaa-aaaa-8aaa-aaaa-aaaaaaaaaaaa'
const device = {
  id,
  kind: 'web',
  platform: 'Windows',
  lastLoginAt: now,
  secret: 'ignored',
  states: [{ source: 'dsh/gateway', status: 'live' }],
}
await observe({
  type: 'snapshot',
  devices: [device, { ...device, kind: 'desktop', id: id + 'x' }, { ...device, id: 'provisional' }],
})
assert.equal(archive.size, 1)
assert.equal((await alias('电脑', id)).status, 200)
await observe({ type: 'removed', deviceId: id })
// Reattach with an empty live directory but the same persistent tables.
const restart = []
apply({ profileContext, inject: (_, run) => restart.push(run(scope)) })
await Promise.all(restart)
const snapshot = async (body) =>
  (
    await aliasRoute.fetch(
      new Request('http://localhost' + aliasRoute.path, {
        method: body ? 'POST' : 'GET',
        headers: { 'X-DSH-Alias': '1', 'X-DSH-History': '1' },
        body: JSON.stringify(body),
      }),
    )
  ).json()
const saved = await snapshot()
assert.equal(saved.names[id], '电脑')
assert.equal(saved.history[0].platform, 'Windows')
assert.equal(saved.history[0].secret, undefined)
assert.ok(saved.history[0].seen)
const past = { ...target, id, historical: true, seen: saved.history[0].seen }
for (const live of [null, false, { ...data, devices: [] }]) {
  const rows = rules.visible(live, saved.history, saved.names)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].historical, true)
  assert.equal(rows[0].id, id)
  assert.equal(rules.visible(live, [], saved.names)[0].id, id)
}
assert.equal(rules.visible({ ...data, devices: [row(id)] }, saved.history, saved.names).length, 1)
assert.ok(rules.matches(data, past, saved.history))
assert.ok(!rules.matches(data, past, []))
assert.ok(!rules.matches(data, { ...past, login: now - 1 }, saved.history))
assert.ok(!rules.matches({ ...data, devices: [row(id)] }, past, saved.history))
assert.ok(!rules.matches({ ...data, currentDeviceId: id }, { ...past, owner: id }, saved.history))
const invoke = (peer, origin = 'http://127.0.0.1:12345') =>
  onUpgrade(
    { socket: { remoteAddress: '127.0.0.1' }, headers: { origin } },
    null,
    null,
    peer,
    async () => {
      forwarded++
    },
  )
await invoke(undefined)
await invoke({ principal: { kind: 'guest' } })
await invoke(scope.connection.browserPeer)
await invoke({ ...owner, bound: true })
await invoke(owner, 'http://127.0.0.1:18080')
assert.equal(registered, 0)
await invoke(owner)
assert.equal(registered, 1)
assert.equal(forwarded, 6)
console.log('Device visibility, estimates, revocation checks and desktop enrollment passed.')
