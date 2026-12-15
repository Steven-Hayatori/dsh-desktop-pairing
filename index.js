import { randomUUID } from 'node:crypto'

const aliasSchema = {
  parse(value) {
    if (
      typeof value !== 'string' ||
      value.length > 40 ||
      /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)
    ) {
      throw new Error('Invalid device alias')
    }
    return value.trim()
  },
}

function deviceRecord(d) {
  const text = (v) => (typeof v === 'string' ? v.slice(0, 128) : '')
  return {
    kind: text(d.kind),
    platform: text(d.platform),
    model: text(d.model),
    browser: { name: text(d.browser?.name) },
    lastLoginAt: Number.isFinite(d.lastLoginAt) ? d.lastLoginAt : null,
    seen: Number.isFinite(d.seen) ? d.seen : null,
  }
}

async function registerAliases(scope) {
  const domain = await scope.storageDomain.open({
    name: 'local_desktop_pairing',
    version: 1,
    tables: { aliases: { valueSchema: aliasSchema } },
  })
  scope.effect(() => () => domain.close(), 'close device aliases')
  const aliases = domain.table('aliases')
  const archive = await scope.storageDomain.open({
    name: 'local_desktop_history',
    version: 1,
    tables: { devices: { valueSchema: { parse: deviceRecord } } },
  })
  scope.effect(() => () => archive.close(), 'close device history')
  const history = archive.table('devices')
  let failed = false
  async function remember(d) {
    // DSH browser recognition derives UUIDv8 IDs; never archive provisional logins.
    if (d.kind === 'desktop' || d.id === scope.deviceHub.hostId || d.id[14] !== '8') return
    const gateway = d.states.find((s) => s.source === 'dsh/gateway')
    if (!gateway || !['live', 'disconnected'].includes(gateway.status)) return
    const old = history.get(d.id)
    const record = deviceRecord({ ...d, seen: gateway.status === 'live' ? Date.now() : old?.seen })
    record.lastLoginAt = Math.max(old?.lastLoginAt || 0, record.lastLoginAt || 0) || null
    await history.put(d.id, record)
  }
  scope.effect(
    () =>
      scope.deviceHub.observeDirectory(async (event) => {
        const devices =
          event.type === 'snapshot' ? event.devices : event.type === 'updated' ? [event.device] : []
        for (const d of devices) {
          try {
            await remember(d)
          } catch {
            failed = true
            scope.logger.warn('Device history write failed')
          }
        }
      }),
    'record recognized remote devices',
  )
  // The Connection registry enforces owner authentication for exact Fetch routes.
  scope.connection.fetch.register({
    path: '/api/local-desktop-pairing/aliases',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (request.headers.get('x-dsh-alias') !== '1') return new Response(null, { status: 403 })
      if (request.method === 'POST') {
        let id, name
        try {
          const data = await request.json()
          id = data.id
          name = aliasSchema.parse(data.name)
          if (
            typeof id !== 'string' ||
            (!scope.deviceHub.get(id) && !history.get(id) && !aliases.get(id))
          )
            throw Error()
        } catch {
          return new Response(null, { status: 400 })
        }
        if (name) await aliases.put(id, name)
        else await aliases.delete(id)
      }
      const names = Object.fromEntries(aliases.entries())
      const result =
        request.headers.get('x-dsh-history') === '1'
          ? {
              names,
              history: Array.from(history.entries(), ([id, record]) => ({ ...record, id })),
              failed,
            }
          : names
      return Response.json(result, {
        headers: { 'Cache-Control': 'no-store' },
      })
    },
  })
}

// Desktop authenticates its own Peer but does not enroll it in Device Hub.
// Only supply a provisional login. The built-in recognition policy must still
// identify the profile before Device Hub permits any device logout.
export function apply(ctx) {
  // The Host provides profileContext before loading plugins. DSH_PROFILE may
  // exist only in the environment passed to child processes.
  if ((ctx.profileContext?.name ?? process.env.DSH_PROFILE) !== 'desktop') return
  ctx.inject(['storageDomain', 'connection', 'deviceHub'], registerAliases)
  ctx.inject(['deviceHub', 'connection', 'webServer'], (scope) => {
    scope.on('webserver/upgrade', async (request, _socket, _head, peer, next) => {
      try {
        if (
          peer?.principal.kind === 'owner' &&
          !peer.signal.aborted &&
          peer !== scope.connection.browserPeer &&
          request.socket.remoteAddress === '127.0.0.1' &&
          request.headers.origin === `http://127.0.0.1:${scope.webServer.port}` &&
          !scope.deviceHub.lookup(peer)
        ) {
          scope.deviceHub.bindLogin(peer, { id: randomUUID(), kind: 'desktop', secure: false })
        }
      } catch {
        // Directory errors must never interrupt the existing desktop connection.
        scope.logger.warn(
          'Desktop device registration unavailable; logout requires a recognized device.',
        )
      }
      await next()
    })
  })
}
