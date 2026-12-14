import { describe, expect, test } from 'vitest'

import { toProviderError } from '@/lib/toProviderError'

describe('toProviderError', () => {
  test('names the provider, the status and what it said', async () => {
    const error = await toProviderError('Groq', new Response('Rate limit reached', { status: 429 }))
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Groq answered 429: Rate limit reached')
  })

  test('leaves the detail off when the reply is empty', async () => {
    const error = await toProviderError('Deepgram', new Response('', { status: 503 }))
    expect(error.message).toBe('Deepgram answered 503')
  })

  test('keeps only the start of a long reply', async () => {
    const error = await toProviderError('Gemini', new Response('x'.repeat(5_000), { status: 500 }))
    expect(error.message).toBe(`Gemini answered 500: ${'x'.repeat(200)}`)
  })
})
