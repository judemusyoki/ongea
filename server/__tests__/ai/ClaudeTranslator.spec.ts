import Anthropic from '@anthropic-ai/sdk'
import { afterEach, describe, expect, test } from 'vitest'

import { type FakeProvider, fakeProvider } from '../helpers/fakeProvider'
import { ClaudeTranslator } from '@/ai/ClaudeTranslator'
import { Language } from '@ongea/shared/constants/Language'
import { TRANSLATION_MODEL } from '@/constants/translator'

let claude: FakeProvider

afterEach(() => claude.close())

/** The reply the Messages API gives, cut down to what the translator reads. */
const reply = (text: string, stopReason = 'end_turn') => ({
  id: 'msg_test',
  type: 'message',
  role: 'assistant',
  model: TRANSLATION_MODEL,
  content: [{ type: 'text', text }],
  stop_reason: stopReason,
  stop_sequence: null,
  usage: { input_tokens: 40, output_tokens: 12 },
})

/** A real translator whose client talks to the stand-in instead of Anthropic. */
const translatorFor = (provider: FakeProvider) =>
  new ClaudeTranslator(
    new Anthropic({ apiKey: 'test-key', baseURL: provider.baseUrl, maxRetries: 0 }),
  )

describe('ClaudeTranslator', () => {
  test('asks the small model for one translation, with thinking off', async () => {
    claude = await fakeProvider({ status: 200, body: reply('Port to er fri.') })
    await translatorFor(claude).translate('gate two is clear', Language.DANISH)

    expect(claude.seen).toHaveLength(1)
    const request = claude.seen[0]!
    expect(request.method).toBe('POST')
    expect(request.url.pathname).toBe('/v1/messages')
    expect(request.headers.authorization).toBe('Bearer test-key')
    expect(request.url.search, 'the key travels in a header, never the address').toBe('')

    const body = JSON.parse(request.body.toString()) as Record<string, unknown>
    expect(body.model).toBe(TRANSLATION_MODEL)
    expect(body.thinking).toEqual({ type: 'disabled' })
    expect(body.output_config).toEqual({ effort: 'low' })
    expect(body.system).toMatch(/into Danish/)
    expect(body.messages).toEqual([
      { role: 'user', content: '<transmission>\ngate two is clear\n</transmission>' },
    ])
  })

  test('returns the translation, trimmed', async () => {
    claude = await fakeProvider({ status: 200, body: reply('  Port to er fri.\n') })
    await expect(
      translatorFor(claude).translate('gate two is clear', Language.DANISH),
    ).resolves.toBe('Port to er fri.')
  })

  test('joins a reply that comes in several pieces and skips what is not text', async () => {
    const body = {
      ...reply(''),
      content: [
        { type: 'thinking', thinking: '', signature: 's' },
        { type: 'text', text: 'Lango la pili ' },
        { type: 'text', text: 'liko wazi.' },
      ],
    }
    claude = await fakeProvider({ status: 200, body })
    await expect(
      translatorFor(claude).translate('gate two is clear', Language.SWAHILI),
    ).resolves.toBe('Lango la pili liko wazi.')
  })

  test('a refusal is an error, not an empty translation', async () => {
    claude = await fakeProvider({ status: 200, body: { ...reply('', 'refusal'), content: [] } })
    await expect(translatorFor(claude).translate('hello', Language.DANISH)).rejects.toThrow(
      /declined to translate/,
    )
  })

  test('a failed request is an error', async () => {
    claude = await fakeProvider({
      status: 500,
      body: { type: 'error', error: { type: 'api_error', message: 'Internal server error' } },
    })
    await expect(translatorFor(claude).translate('hello', Language.DANISH)).rejects.toThrow(
      Anthropic.APIError,
    )
  })
})
