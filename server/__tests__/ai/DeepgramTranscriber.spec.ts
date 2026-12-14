import { afterEach, describe, expect, test } from 'vitest'

import { type FakeProvider, fakeProvider } from '../helpers/fakeProvider'
import { DeepgramTranscriber } from '@/ai/DeepgramTranscriber'

const transcriptReply = (transcript: string) => ({
  status: 200,
  body: { results: { channels: [{ alternatives: [{ transcript, confidence: 0.99 }] }] } },
})

let deepgram: FakeProvider

afterEach(() => deepgram.close())

describe('DeepgramTranscriber', () => {
  test('sends the clip as WAV with the key and returns the transcript', async () => {
    deepgram = await fakeProvider(transcriptReply('Gate two is clear.'))
    const transcriber = new DeepgramTranscriber({
      apiKey: 'test-key',
      language: 'multi',
      baseUrl: deepgram.baseUrl,
    })

    expect(await transcriber.transcribe(Buffer.alloc(6400, 1), 16_000)).toBe('Gate two is clear.')

    expect(deepgram.seen).toHaveLength(1)
    const request = deepgram.seen[0]!
    expect(request.method).toBe('POST')
    expect(request.url.pathname).toBe('/v1/listen')
    expect(request.url.searchParams.get('model')).toBe('nova-3')
    expect(request.url.searchParams.get('smart_format')).toBe('true')
    expect(request.url.searchParams.get('language')).toBe('multi')
    expect(request.headers.authorization).toBe('Token test-key')
    expect(request.headers['content-type']).toBe('audio/wav')
    expect(request.body, 'the WAV header plus the whole clip').toHaveLength(44 + 6400)
    expect(request.body.toString('ascii', 0, 4)).toBe('RIFF')
  })

  test('leaves the language to the provider unless one is set', async () => {
    deepgram = await fakeProvider(transcriptReply('hello'))
    const transcriber = new DeepgramTranscriber({ apiKey: 'k', baseUrl: deepgram.baseUrl })

    await transcriber.transcribe(Buffer.alloc(640), 16_000)

    expect(deepgram.seen[0]!.url.searchParams.has('language')).toBe(false)
  })

  test('a clip with no speech gives an empty transcript', async () => {
    deepgram = await fakeProvider({
      status: 200,
      body: { results: { channels: [{ alternatives: [] }] } },
    })
    const transcriber = new DeepgramTranscriber({ apiKey: 'k', baseUrl: deepgram.baseUrl })

    expect(await transcriber.transcribe(Buffer.alloc(640), 16_000)).toBe('')
  })

  test('a refused request is an error that names the status', async () => {
    deepgram = await fakeProvider({ status: 401, body: { err_msg: 'Invalid credentials.' } })
    const transcriber = new DeepgramTranscriber({ apiKey: 'wrong', baseUrl: deepgram.baseUrl })

    await expect(transcriber.transcribe(Buffer.alloc(640), 16_000)).rejects.toThrow(
      /Deepgram answered 401/,
    )
  })

  test('a request that hangs is given up on', async () => {
    deepgram = await fakeProvider(null)
    const transcriber = new DeepgramTranscriber({
      apiKey: 'k',
      baseUrl: deepgram.baseUrl,
      timeoutMs: 100,
    })

    await expect(transcriber.transcribe(Buffer.alloc(640), 16_000)).rejects.toThrow()
    expect(deepgram.seen, 'the request did reach the provider').toHaveLength(1)
  })
})
