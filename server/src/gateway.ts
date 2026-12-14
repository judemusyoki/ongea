import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { WebSocket, WebSocketServer, type RawData } from 'ws';
import type { ClientMessage } from '@ongea/shared';
import type { Connection, Hub } from './hub';

export interface GatewayOptions {
  heartbeatMs: number;
  /** Audio frames are dropped for a listener whose socket has more than this queued. */
  maxBufferedBytes: number;
}

/** Largest frame accepted from a client: two seconds of audio. */
const MAX_PAYLOAD_BYTES = 64 * 1024;

export function parseClientMessage(text: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const m = value as Record<string, unknown>;
  switch (m.type) {
    case 'join':
      return typeof m.channel === 'string' && typeof m.name === 'string'
        ? { type: 'join', channel: m.channel, name: m.name }
        : null;
    case 'leave':
    case 'ptt_down':
    case 'ptt_up':
      return { type: m.type };
    case 'client_transcript':
      return typeof m.transmissionId === 'string' && typeof m.text === 'string'
        ? { type: 'client_transcript', transmissionId: m.transmissionId, text: m.text }
        : null;
    case 'catch_up':
      if (m.since === undefined) return { type: 'catch_up' };
      return typeof m.since === 'number' && Number.isFinite(m.since) ? { type: 'catch_up', since: m.since } : null;
    default:
      return null;
  }
}

function toBuffer(data: RawData): Buffer {
  if (Buffer.isBuffer(data)) return data;
  return Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data);
}

/** Accepts WebSocket connections on `/ws` and feeds them to the hub. */
export function attachGateway(server: Server, hub: Hub, options: GatewayOptions): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_PAYLOAD_BYTES });
  const alive = new WeakSet<WebSocket>();

  wss.on('connection', (ws) => {
    const id = randomUUID();
    const conn: Connection = {
      id,
      send(message) {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
      },
      sendAudio(frame) {
        // Late audio is worthless, so a slow listener loses frames instead of building a queue.
        if (ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > options.maxBufferedBytes) return false;
        ws.send(frame, { binary: true });
        return true;
      },
    };

    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        hub.handleAudio(id, toBuffer(data));
        return;
      }
      const message = parseClientMessage(toBuffer(data).toString('utf8'));
      if (message) hub.handleMessage(id, message);
      else conn.send({ type: 'error', code: 'bad_message', message: 'Unrecognised message.' });
    });
    ws.on('close', () => hub.disconnect(id));
    // ws closes the socket itself after an error (an oversized frame, for example); 'close' does the cleanup.
    ws.on('error', () => {});

    hub.connect(conn);
  });

  // A phone that walks out of coverage never sends a close frame. Anyone who misses a ping
  // round is dropped, which also frees the floor if they were holding it.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) {
        ws.terminate();
        continue;
      }
      alive.delete(ws);
      ws.ping();
    }
  }, options.heartbeatMs);
  wss.on('close', () => clearInterval(heartbeat));

  return wss;
}
