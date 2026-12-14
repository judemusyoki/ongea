// Node
import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'

// Third-party
import { WebSocket, WebSocketServer } from 'ws'

// Lib
import { parseClientMessage } from '@/lib/parseClientMessage'
import { toBuffer } from '@/lib/toBuffer'

// Server
import type { Hub } from '@/hub/Hub'

// Types
import type { GatewayOptions } from '@/types/gateway'
import type { Connection } from '@/types/hub'

// Constants
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'
import { MAX_PAYLOAD_BYTES } from '@/constants/gateway'

/** Accepts WebSocket connections on `/ws` and feeds them to the hub. */
export const attachGateway = (
  server: Server,
  hub: Hub,
  options: GatewayOptions,
): WebSocketServer => {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_PAYLOAD_BYTES })
  const alive = new WeakSet<WebSocket>()

  wss.on('connection', (ws) => {
    const id = randomUUID()
    const conn: Connection = {
      id,
      send(message) {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message))
      },
      sendAudio(frame) {
        // Late audio is worthless, so a slow listener loses frames instead of building a queue.
        if (ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > options.maxBufferedBytes) {
          return false
        }
        ws.send(frame, { binary: true })
        return true
      },
    }

    alive.add(ws)
    ws.on('pong', () => alive.add(ws))
    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        hub.handleAudio(id, toBuffer(data))
        return
      }
      const message = parseClientMessage(toBuffer(data).toString('utf8'))
      if (message) hub.handleMessage(id, message)
      else {
        conn.send({
          type: 'error',
          code: ErrorCode.BAD_MESSAGE,
          message: 'Unrecognised message.',
        })
      }
    })
    ws.on('close', () => hub.disconnect(id))
    // ws closes the socket itself after an error (an oversized frame, for example); 'close' does the cleanup.
    ws.on('error', () => {})

    hub.connect(conn)
  })

  // A phone that walks out of coverage never sends a close frame. Anyone who misses a ping
  // round is dropped, which also frees the floor if they were holding it.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) {
        ws.terminate()
        continue
      }
      alive.delete(ws)
      ws.ping()
    }
  }, options.heartbeatMs)
  wss.on('close', () => clearInterval(heartbeat))

  return wss
}
