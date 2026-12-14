// Lib
import { pcmToWav } from '@/lib/pcmToWav'
import { toProviderError } from '@/lib/toProviderError'

// Types
import type { GeminiInteraction, GeminiOptions, Transcriber } from '@/types/ai'

// Constants
import { GEMINI_BASE_URL, GEMINI_MODEL, SPEECH_TIMEOUT_MS } from '@/constants/speech'

/** Speech-to-text through Google's Gemini Transcribe: one finished clip in, one transcript out. */
export class GeminiTranscriber implements Transcriber {
  private readonly url: string
  private readonly apiKey: string
  private readonly languages: string[]
  private readonly timeoutMs: number

  constructor(options: GeminiOptions) {
    this.url = new URL('/v1beta/interactions', options.baseUrl ?? GEMINI_BASE_URL).toString()
    this.apiKey = options.apiKey
    this.languages = options.languages ?? []
    this.timeoutMs = options.timeoutMs ?? SPEECH_TIMEOUT_MS
  }

  async transcribe(pcm: Buffer, sampleRate: number): Promise<string> {
    const response = await fetch(this.url, {
      method: 'POST',
      // The key goes in a header, never the URL, so it cannot end up in a log line.
      headers: { 'x-goog-api-key': this.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        // A 30-second clip is about 1.3 MB as base64, well inside the 20 MB limit for inline audio.
        input: [
          {
            type: 'audio',
            data: pcmToWav(pcm, sampleRate).toString('base64'),
            mime_type: 'audio/wav',
          },
        ],
        ...(this.languages.length > 0 && {
          generation_config: { transcription_config: { language_codes: this.languages } },
        }),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    })
    if (!response.ok) throw await toProviderError('Gemini', response)
    const body = (await response.json()) as GeminiInteraction
    if (body.status === 'failed') throw new Error('Gemini could not transcribe the clip')
    return (body.steps ?? [])
      .flatMap((step) => step.content ?? [])
      .filter((part) => part.type === 'text')
      .map((part) => part.text ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  }
}
