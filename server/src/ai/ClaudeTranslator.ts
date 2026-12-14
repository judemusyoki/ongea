// Third-party
import Anthropic from '@anthropic-ai/sdk'

// Lib
import { buildTranslationPrompt } from '@/lib/buildTranslationPrompt'
import { createLimiter } from '@/lib/createLimiter'

// Types
import type { Translator } from '@/types/ai'

// Constants
import type { Language } from '@ongea/shared/constants/Language'
import {
  MAX_TRANSLATIONS_AT_ONCE,
  TRANSLATION_MAX_TOKENS,
  TRANSLATION_MODEL,
  TRANSLATION_TIMEOUT_MS,
} from '@/constants/translator'

export class ClaudeTranslator implements Translator {
  private readonly limit = createLimiter(MAX_TRANSLATIONS_AT_ONCE)

  constructor(private readonly client: Anthropic) {}

  /** Returns a translator if Anthropic credentials resolve and work, else null. Same free check as the summariser. */
  static async create(): Promise<ClaudeTranslator | null> {
    try {
      const client = new Anthropic()
      await client.models.retrieve(TRANSLATION_MODEL, {}, { timeout: 5_000, maxRetries: 0 })
      return new ClaudeTranslator(client)
    } catch {
      return null
    }
  }

  translate(text: string, language: Language): Promise<string> {
    return this.limit(async () => {
      const message = await this.client.messages.create(
        {
          model: TRANSLATION_MODEL,
          max_tokens: TRANSLATION_MAX_TOKENS,
          // A sentence or two of translation needs no deliberation; this keeps the wait short.
          thinking: { type: 'disabled' },
          output_config: { effort: 'low' },
          system: buildTranslationPrompt(language),
          messages: [{ role: 'user', content: `<transmission>\n${text}\n</transmission>` }],
        },
        { timeout: TRANSLATION_TIMEOUT_MS },
      )
      if (message.stop_reason === 'refusal') throw new Error('the model declined to translate')
      return message.content
        .flatMap((block) => (block.type === 'text' ? [block.text] : []))
        .join('')
        .trim()
    })
  }
}
