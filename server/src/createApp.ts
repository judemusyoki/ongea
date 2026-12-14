// Node
import { createServer } from 'node:http'

// Lib
import { sendJson } from '@/lib/sendJson'

// Server
import { attachGateway } from '@/attachGateway'
import { Hub } from '@/hub/Hub'

// Types
import type { App, AppOptions } from '@/types/app'

/** Wires the hub to an HTTP server with the WebSocket gateway attached. Call `server.listen` to start it. */
export const createApp = (options: AppOptions): App => {
  const hub = new Hub(options)

  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost')
    if (req.method === 'GET' && pathname === '/health') {
      sendJson(res, 200, {
        status: 'ok',
        uptimeSec: Math.round(process.uptime()),
        ...hub.stats(),
      })
    } else if (req.method === 'GET' && pathname === '/api/channels') {
      sendJson(res, 200, hub.listChannels())
    } else {
      sendJson(res, 404, { error: 'not_found' })
    }
  })

  const wss = attachGateway(server, hub, options)

  return {
    server,
    hub,
    close: () =>
      new Promise((resolve) => {
        for (const ws of wss.clients) ws.close(1001, 'server shutting down')
        wss.close()
        server.close(() => resolve())
        server.closeAllConnections()
      }),
  }
}
