import { randomUUID } from 'node:crypto'

// Desktop authenticates its own Peer but does not enroll it in Device Hub.
// Only supply a provisional login. The built-in recognition policy must still
// identify the profile before Device Hub permits any device logout.
export function apply(ctx) {
  if (process.env.DSH_PROFILE !== 'desktop') return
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
