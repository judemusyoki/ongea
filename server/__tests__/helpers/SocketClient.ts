import { WebSocket } from 'ws'

import type { ClientMessage, ServerMessage } from '@ongea/shared/types'

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>

/** How long `next` and `nextAudio` wait before failing the spec. */
const WAIT_MS = 2_000

/** A real WebSocket client that queues what it receives, for the integration specs. */
export class SocketClient {
  private readonly messages: ServerMessage[] = []
  private readonly audio: Buffer[] = []
  private wake: (() => void) | null = null

  private constructor(readonly ws: WebSocket) {
    ws.on('message', (data, isBinary) => {
      if (isBinary) this.audio.push(data as Buffer)
      else this.messages.push(JSON.parse(data.toString()) as ServerMessage)
      this.wake?.()
    })
  }

  /** Connects to the server listening on `port`. */
  static async open(port: number): Promise<SocketClient> {
    const ws = new WebSocket(`ws://localhost:${port}/ws`)
    const client = new SocketClient(ws)
    await new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject))
    return client
  }

  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message))
  }

  private async take<T>(queue: T[], match: (item: T) => boolean, what: string): Promise<T> {
    const deadline = Date.now() + WAIT_MS
    for (;;) {
      const index = queue.findIndex(match)
      if (index >= 0) return queue.splice(index, 1)[0]!
      const remaining = deadline - Date.now()
      if (remaining <= 0) throw new Error(`timed out waiting for ${what}`)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, remaining)
        this.wake = () => {
          clearTimeout(timer)
          resolve()
        }
      })
    }
  }

  /** The next message of this type, skipping any others that arrived before it. */
  next<T extends ServerMessage['type']>(type: T): Promise<Of<T>> {
    return this.take(this.messages, (m) => m.type === type, `"${type}"`) as Promise<Of<T>>
  }

  /** Whether a message of this type has arrived and not been taken yet. Does not wait. */
  has(type: ServerMessage['type']): boolean {
    return this.messages.some((m) => m.type === type)
  }

  nextAudio(): Promise<Buffer> {
    return this.take(this.audio, () => true, 'an audio frame')
  }
}
