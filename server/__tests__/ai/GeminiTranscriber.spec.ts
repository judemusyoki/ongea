import { afterEach, describe, expect, test } from 'vitest'

import { type FakeProvider, fakeProvider } from '../helpers/fakeProvider'
import { GeminiTranscriber } from '@/ai/GeminiTranscriber'

const interactionReply = (...texts: string[]) => ({
  status: 200,
  body: {
    id: 'interactions/abc123',
    status: 'completed',
    steps: [
      {
        type: 'model_output',
        content: texts.map((text) => ({ type: 'text', text, annotations: [] })),
      },
    ],
  },
})

let gemini: FakeProvider

afterEach(() => gemini.close())

describe('GeminiTranscriber', () => {
  test('sends the clip inline as base64 WAV with the key in a header and returns the transcript', async () => {
    gemini = await fakeProvider(interactionReply('Gate two is clear.'))
    const transcriber = new GeminiTranscriber({
      apiKey: 'test-key',
      languages: ['en-US', 'sw-KE'],
      baseUrl: gemini.baseUrl,
    })

    expect(await transcriber.transcribe(Buffer.alloc(6400, 1), 16_000)).toBe('Gate two is clear.')

    expect(gemini.seen).toHaveLength(1)
    const request = gemini.seen[0]!
    expect(request.method).toBe('POST')
    expect(request.url.pathname).toBe('/v1beta/interactions')
    expect(request.url.search, 'the key is not in the address').toBe('')
    expect(request.headers['x-goog-api-key']).toBe('test-key')
    expect(request.headers['content-type']).toBe('application/json')

    const body = JSON.parse(request.body.toString('utf8'))
    expect(body.model).toBe('gemini-transcribe-1')
    expect(body.generation_config).toEqual({
      transcription_config: { language_codes: ['en-US', 'sw-KE'] },
    })
    expect(body.input).toHaveLength(1)
    expect(body.input[0].type).toBe('audio')
    expect(body.input[0].mime_type).toBe('audio/wav')
    const wav = Buffer.from(body.input[0].data, 'base64')
    expect(wav, 'the WAV header plus the whole clip').toHaveLength(44 + 6400)
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF')
  })

  test('leaves the language to the model unless one is set', async () => {
    gemini = await fakeProvider(interactionReply('hello'))
    const transcriber = new GeminiTranscriber({ apiKey: 'k', baseUrl: gemini.baseUrl })

    await transcriber.transcribe(Buffer.alloc(640), 16_000)

    expect(JSON.parse(gemini.seen[0]!.body.toString('utf8'))).not.toHaveProperty(
      'generation_config',
    )
  })

  test('joins a transcript that comes in pieces', async () => {
    gemini = await fakeProvider(interactionReply('Truck is late.', ' North gate at three thirty. '))
    const transcriber = new GeminiTranscriber({ apiKey: 'k', baseUrl: gemini.baseUrl })

    expect(await transcriber.transcribe(Buffer.alloc(640), 16_000)).toBe(
      'Truck is late. North gate at three thirty.',
    )
  })

  test('a clip with no speech gives an empty transcript', async () => {
    gemini = await fakeProvider({
      status: 200,
      body: { id: 'interactions/x', status: 'completed', steps: [] },
    })
    const transcriber = new GeminiTranscriber({ apiKey: 'k', baseUrl: gemini.baseUrl })

    expect(await transcriber.transcribe(Buffer.alloc(640), 16_000)).toBe('')
  })

  test('a refused request is an error that names the status', async () => {
    gemini = await fakeProvider({
      status: 429,
      body: { error: { code: 429, status: 'RESOURCE_EXHAUSTED' } },
    })
    const transcriber = new GeminiTranscriber({ apiKey: 'k', baseUrl: gemini.baseUrl })

    await expect(transcriber.transcribe(Buffer.alloc(640), 16_000)).rejects.toThrow(
      /Gemini answered 429/,
    )
  })

  test('a reply that reports failure is an error', async () => {
    gemini = await fakeProvider({ status: 200, body: { id: 'interactions/x', status: 'failed' } })
    const transcriber = new GeminiTranscriber({ apiKey: 'k', baseUrl: gemini.baseUrl })

    await expect(transcriber.transcribe(Buffer.alloc(640), 16_000)).rejects.toThrow(
      /could not transcribe/,
    )
  })
})
