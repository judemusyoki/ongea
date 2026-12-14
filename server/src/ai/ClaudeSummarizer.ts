// Third-party
import Anthropic from '@anthropic-ai/sdk'

// Lib
import { buildSummaryPrompt } from '@/lib/buildSummaryPrompt'

// Server
import { SummaryError } from '@/ai/SummaryError'

// Types
import type { Summarizer, SummaryRequest } from '@/types/ai'

// Constants
import { SUMMARY_MODEL, SUMMARY_SYSTEM_PROMPT } from '@/constants/summarizer'

export class ClaudeSummarizer implements Summarizer {
  private constructor(private readonly client: Anthropic) {}

  /**
   * Returns a summarizer if Anthropic credentials resolve and work, else null.
   * The check is a free metadata call, so the server can tell clients up front
   * whether summaries are available instead of failing on first use.
   */
  static async create(): Promise<ClaudeSummarizer | null> {
    try {
      // Zero-arg client: ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile.
      const client = new Anthropic()
      await client.models.retrieve(SUMMARY_MODEL, {}, { timeout: 5_000, maxRetries: 0 })
      return new ClaudeSummarizer(client)
    } catch {
      return null
    }
  }

  async summarize(
    request: SummaryRequest,
    onDelta: (text: string) => void,
    signal: AbortSignal,
  ): Promise<void> {
    try {
      const stream = this.client.beta.messages.stream(
        {
          model: SUMMARY_MODEL,
          max_tokens: 16_000,
          // A short summary is routine work; low effort keeps the wait short.
          output_config: { effort: 'low' },
          // If a safety classifier declines the request, the API reruns it on a fallback model.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system: SUMMARY_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: buildSummaryPrompt(request, Date.now()) }],
        },
        { signal },
      )
      stream.on('text', onDelta)
      const message = await stream.finalMessage()
      if (message.stop_reason === 'refusal') {
        throw new SummaryError('The AI declined to summarise this conversation.')
      }
    } catch (error) {
      if (error instanceof SummaryError) throw error
      if (error instanceof Anthropic.AuthenticationError) {
        throw new SummaryError('AI summaries are not configured correctly on the server.')
      }
      if (error instanceof Anthropic.RateLimitError) {
        throw new SummaryError('The AI is busy right now. Try again in a moment.')
      }
      throw error
    }
  }
}
