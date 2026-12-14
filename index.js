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

async function registerAliases(scope) {
  const domain = await scope.storageDomain.open({
    name: 'local-desktop-pairing',
    version: 1,
    tables: { aliases: { valueSchema: aliasSchema } },
  })
  scope.effect(() => () => domain.close(), 'close device aliases')
  const aliases = domain.table('aliases')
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
          if (typeof id !== 'string' || !scope.deviceHub.get(id)) throw Error()
        } catch {
          return new Response(null, { status: 400 })
        }
        if (name) await aliases.put(id, name)
        else await aliases.delete(id)
      }
      return Response.json(Object.fromEntries(aliases.entries()), {
        headers: { 'Cache-Control': 'no-store' },
      })
    },
  })
}

// Desktop authenticates its own Peer but does not enroll it in Device Hub.
// Only supply a provisional login. The built-in recognition policy must still
// identify the profile before Device Hub permits any device logout.
export function apply(ctx) {
  if (process.env.DSH_PROFILE !== 'desktop') return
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
