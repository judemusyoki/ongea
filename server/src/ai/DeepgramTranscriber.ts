// Lib
import { pcmToWav } from '@/lib/pcmToWav'
import { toProviderError } from '@/lib/toProviderError'

// Types
import type { DeepgramOptions, DeepgramResponse, Transcriber } from '@/types/ai'

// Constants
import { DEEPGRAM_BASE_URL, DEEPGRAM_MODEL, SPEECH_TIMEOUT_MS } from '@/constants/speech'

/**
 * Speech-to-text through Deepgram's pre-recorded endpoint: one finished clip in, one transcript out.
 * Push-to-talk suits it, because every button release is a complete utterance.
 */
export class DeepgramTranscriber implements Transcriber {
  private readonly url: string
  private readonly apiKey: string
  private readonly timeoutMs: number

  constructor(options: DeepgramOptions) {
    const url = new URL('/v1/listen', options.baseUrl ?? DEEPGRAM_BASE_URL)
    url.searchParams.set('model', DEEPGRAM_MODEL)
    // Punctuation, capitals and readable numbers: the log is read by people and by the summariser.
    url.searchParams.set('smart_format', 'true')
    if (options.language) url.searchParams.set('language', options.language)
    this.url = url.toString()
    this.apiKey = options.apiKey
    this.timeoutMs = options.timeoutMs ?? SPEECH_TIMEOUT_MS
  }

  async transcribe(pcm: Buffer, sampleRate: number): Promise<string> {
    const response = await fetch(this.url, {
      method: 'POST',
      headers: { authorization: `Token ${this.apiKey}`, 'content-type': 'audio/wav' },
      // Copied into a plain byte array, which is what `fetch` is typed to accept.
      body: new Uint8Array(pcmToWav(pcm, sampleRate)),
      signal: AbortSignal.timeout(this.timeoutMs),
    })
    if (!response.ok) throw await toProviderError('Deepgram', response)
    const body = (await response.json()) as DeepgramResponse
    return body.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? ''
  }
}
