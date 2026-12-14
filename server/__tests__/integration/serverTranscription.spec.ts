import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { type FakeProvider, fakeProvider } from '../helpers/fakeProvider'
import { SocketClient } from '../helpers/SocketClient'
import { DeepgramTranscriber } from '@/ai/DeepgramTranscriber'
import { createApp } from '@/createApp'
import type { App } from '@/types/app'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { TranscriptionSource } from '@ongea/shared/constants/TranscriptionSource'

/**
 * The whole server path for a transcript: a clip arrives over a real socket, the
 * hub hands it to a real provider client, which posts it over HTTP to a stand-in
 * provider, and the text comes back to everyone on the channel.
 */

let provider: FakeProvider
let app: App
let port: number

beforeAll(async () => {
  provider = await fakeProvider({
    status: 200,
    body: { results: { channels: [{ alternatives: [{ transcript: 'Gate two is clear.' }] }] } },
  })
  app = createApp({
    maxTalkMs: 5_000,
    historyLimit: 50,
    heartbeatMs: 15_000,
    maxBufferedBytes: 64 * 1024,
    transcriber: new DeepgramTranscriber({ apiKey: 'test-key', baseUrl: provider.baseUrl }),
  })
  await new Promise<void>((resolve) => app.server.listen(0, resolve))
  port = (app.server.address() as AddressInfo).port
})

afterAll(async () => {
  await app.close()
  await provider.close()
})

/** 40 ms of audio: 640 samples at 16 kHz, two bytes each. */
const frame = () => Buffer.alloc(1280, 3)

describe('server transcription over a real socket', () => {
  test('everyone on the channel gets the transcript of what was said', async () => {
    const alice = await SocketClient.open(port)
    const bob = await SocketClient.open(port)
    expect((await alice.next('welcome')).transcription).toBe(TranscriptionSource.SERVER)
    await bob.next('welcome')

    alice.send({ type: 'join', channel: 'ops', name: 'Alice' })
    await alice.next('joined')
    bob.send({ type: 'join', channel: 'ops', name: 'Bob' })
    await bob.next('joined')

    alice.send({ type: 'ptt_down' })
    const granted = await alice.next('floor_granted')
    // 400 ms of audio: more than the shortest clip worth transcribing.
    for (let i = 0; i < 10; i += 1) {
      alice.ws.send(frame())
      await bob.nextAudio()
    }
    alice.send({ type: 'ptt_up' })

    const released = await bob.next('floor_released')
    expect(released.reason).toBe(ReleaseReason.RELEASED)
    expect(released.logged).toBe(true)

    for (const listener of [alice, bob]) {
      const transcript = await listener.next('transcript')
      expect(transcript.transmissionId).toBe(granted.transmissionId)
      expect(transcript.speaker.name).toBe('Alice')
      expect(transcript.text).toBe('Gate two is clear.')
    }

    expect(provider.seen, 'one request for one clip').toHaveLength(1)
    const request = provider.seen[0]!
    expect(request.headers['content-type']).toBe('audio/wav')
    expect(request.body, 'the WAV header plus all ten frames').toHaveLength(44 + 10 * 1280)

    // Someone who joins afterwards finds the transcript already in the log.
    const carol = await SocketClient.open(port)
    await carol.next('welcome')
    carol.send({ type: 'join', channel: 'ops', name: 'Carol' })
    const joined = await carol.next('joined')
    expect(joined.history.map((t) => t.transcript)).toEqual(['Gate two is clear.'])

    for (const client of [alice, bob, carol]) client.ws.close()
  })

  test("a speaker's own transcript is ignored when the server transcribes", async () => {
    const dana = await SocketClient.open(port)
    await dana.next('welcome')
    dana.send({ type: 'join', channel: 'night', name: 'Dana' })
    await dana.next('joined')

    dana.send({ type: 'ptt_down' })
    const granted = await dana.next('floor_granted')
    for (let i = 0; i < 10; i += 1) dana.ws.send(frame())
    dana.send({ type: 'ptt_up' })
    await dana.next('floor_released')
    dana.send({
      type: 'client_transcript',
      transmissionId: granted.transmissionId,
      text: 'something the browser made up',
    })

    expect((await dana.next('transcript')).text).toBe('Gate two is clear.')
    dana.ws.close()
  })
})
