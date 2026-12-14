import { afterEach, describe, expect, test } from 'vitest'

import { type FakeProvider, fakeProvider } from '../helpers/fakeProvider'
import { GroqTranscriber } from '@/ai/GroqTranscriber'

let groq: FakeProvider

afterEach(() => groq.close())

describe('GroqTranscriber', () => {
  test('sends the clip as a WAV file upload with the key and returns the transcript', async () => {
    groq = await fakeProvider({
      status: 200,
      body: { text: 'Gate two is clear.', x_groq: { id: 'req_1' } },
    })
    const transcriber = new GroqTranscriber({
      apiKey: 'test-key',
      language: 'en',
      baseUrl: groq.baseUrl,
    })

    expect(await transcriber.transcribe(Buffer.alloc(6400, 1), 16_000)).toBe('Gate two is clear.')

    expect(groq.seen).toHaveLength(1)
    const request = groq.seen[0]!
    expect(request.method).toBe('POST')
    expect(request.url.pathname).toBe('/openai/v1/audio/transcriptions')
    expect(request.headers.authorization).toBe('Bearer test-key')
    expect(request.headers['content-type']).toMatch(/^multipart\/form-data; boundary=/)
    const body = request.body.toString('latin1')
    expect(body).toMatch(
      /name="file"; filename="clip\.wav"\r\nContent-Type: audio\/wav\r\n\r\nRIFF/,
    )
    expect(body).toMatch(/name="model"\r\n\r\nwhisper-large-v3-turbo\r\n/)
    expect(body).toMatch(/name="response_format"\r\n\r\njson\r\n/)
    expect(body).toMatch(/name="language"\r\n\r\nen\r\n/)
    expect(request.body.length, 'the whole clip is in the upload').toBeGreaterThan(44 + 6400)
  })

  test('leaves the language to the model unless one is set', async () => {
    groq = await fakeProvider({ status: 200, body: { text: 'hello' } })
    const transcriber = new GroqTranscriber({ apiKey: 'k', baseUrl: groq.baseUrl })

    await transcriber.transcribe(Buffer.alloc(640), 16_000)

    expect(groq.seen[0]!.body.toString('latin1')).not.toMatch(/name="language"/)
  })

  test('a clip with no speech gives an empty transcript', async () => {
    groq = await fakeProvider({ status: 200, body: {} })
    const transcriber = new GroqTranscriber({ apiKey: 'k', baseUrl: groq.baseUrl })

    expect(await transcriber.transcribe(Buffer.alloc(640), 16_000)).toBe('')
  })

  test('a refused request is an error that names the status', async () => {
    groq = await fakeProvider({
      status: 429,
      body: { error: { message: 'Rate limit reached', type: 'rate_limit' } },
    })
    const transcriber = new GroqTranscriber({ apiKey: 'k', baseUrl: groq.baseUrl })

    await expect(transcriber.transcribe(Buffer.alloc(640), 16_000)).rejects.toThrow(
      /Groq answered 429/,
    )
  })
})
