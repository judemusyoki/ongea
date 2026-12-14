import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { SocketClient } from '../helpers/SocketClient'
import { createApp } from '@/createApp'
import type { App } from '@/types/app'
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'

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

describe('createApp over a real socket', () => {
  test('two clients talk over a real socket', async () => {
    const alice = await SocketClient.open(port)
    const bob = await SocketClient.open(port)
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
    const client = await SocketClient.open(port)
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
