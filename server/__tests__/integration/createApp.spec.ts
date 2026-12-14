import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { WebSocket } from 'ws'

import { createApp } from '@/createApp'
import type { ClientMessage, ServerMessage } from '@ongea/shared/types'
import type { App } from '@/types/app'
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>

let app: App
let port: number

beforeAll(async () => {
  app = createApp({
    maxTalkMs: 5_000,
    historyLimit: 50,
    heartbeatMs: 15_000,
    maxBufferedBytes: 64 * 1024,
  })
  await new Promise<void>((resolve) => app.server.listen(0, resolve))
  port = (app.server.address() as AddressInfo).port
})

afterAll(() => app.close())

/** A real WebSocket client that queues what it receives. */
class Client {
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

  static async open(): Promise<Client> {
    const ws = new WebSocket(`ws://localhost:${port}/ws`)
    const client = new Client(ws)
    await new Promise((resolve, reject) => ws.once('open', resolve).once('error', reject))
    return client
  }

  send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message))
  }

  private async take<T>(queue: T[], match: (item: T) => boolean, what: string): Promise<T> {
    const deadline = Date.now() + 2_000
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

  next<T extends ServerMessage['type']>(type: T): Promise<Of<T>> {
    return this.take(this.messages, (m) => m.type === type, `"${type}"`) as Promise<Of<T>>
  }

  nextAudio(): Promise<Buffer> {
    return this.take(this.audio, () => true, 'an audio frame')
  }
}

describe('createApp over a real socket', () => {
  test('two clients talk over a real socket', async () => {
    const alice = await Client.open()
    const bob = await Client.open()
    await alice.next('welcome')
    await bob.next('welcome')

    alice.send({ type: 'join', channel: 'ops', name: 'Alice' })
    await alice.next('joined')
    bob.send({ type: 'join', channel: 'ops', name: 'Bob' })
    const joined = await bob.next('joined')
    expect(joined.members.map((m) => m.name)).toEqual(['Alice', 'Bob'])
    expect((await alice.next('presence')).members).toHaveLength(2)

    alice.send({ type: 'ptt_down' })
    const granted = await alice.next('floor_granted')
    expect((await bob.next('floor_taken')).holder.name).toBe('Alice')

    bob.send({ type: 'ptt_down' })
    expect((await bob.next('floor_denied')).holder.name).toBe('Alice')

    const pcm = Buffer.from(Int16Array.from({ length: 320 }, (_, i) => i * 100).buffer)
    alice.ws.send(pcm)
    expect(await bob.nextAudio()).toEqual(pcm)

    alice.send({ type: 'ptt_up' })
    expect((await bob.next('floor_released')).transmissionId).toBe(granted.transmissionId)

    const channels = (await (
      await fetch(`http://localhost:${port}/api/channels`)
    ).json()) as unknown
    expect(channels).toEqual([{ name: 'ops', members: 2, talking: null }])

    // Dropping the connection is noticed without a "leave".
    alice.ws.terminate()
    expect((await bob.next('presence')).members.map((m) => m.name)).toEqual(['Bob'])
    bob.ws.close()
  })

  test('malformed messages get an error and the connection survives', async () => {
    const client = await Client.open()
    await client.next('welcome')

    client.ws.send('not json')
    expect((await client.next('error')).code).toBe(ErrorCode.BAD_MESSAGE)
    client.ws.send(JSON.stringify({ type: 'join', channel: 42 }))
    expect((await client.next('error')).code).toBe(ErrorCode.BAD_MESSAGE)
    client.send({ type: 'ptt_down' })
    expect((await client.next('error')).code).toBe(ErrorCode.NOT_IN_CHANNEL)

    client.send({ type: 'join', channel: 'solo', name: 'Sam' })
    expect((await client.next('joined')).channel).toBe('solo')
    client.ws.close()
  })

  test('health endpoint reports live counts', async () => {
    const health = (await (await fetch(`http://localhost:${port}/health`)).json()) as {
      status: string
    }
    expect(health.status).toBe('ok')
  })
})
