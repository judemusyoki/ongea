// Lib
import { pcmToWav } from '@/lib/pcmToWav'
import { toProviderError } from '@/lib/toProviderError'

// Types
import type { GroqOptions, GroqResponse, Transcriber } from '@/types/ai'

// Constants
import { GROQ_BASE_URL, GROQ_MODEL, SPEECH_TIMEOUT_MS } from '@/constants/speech'

/** Speech-to-text through Groq's hosted Whisper: one finished clip in, one transcript out. */
export class GroqTranscriber implements Transcriber {
  private readonly url: string
  private readonly apiKey: string
  private readonly language: string | undefined
  private readonly timeoutMs: number

  constructor(options: GroqOptions) {
    this.url = new URL(
      '/openai/v1/audio/transcriptions',
      options.baseUrl ?? GROQ_BASE_URL,
    ).toString()
    this.apiKey = options.apiKey
    this.language = options.language
    this.timeoutMs = options.timeoutMs ?? SPEECH_TIMEOUT_MS
  }

  async transcribe(pcm: Buffer, sampleRate: number): Promise<string> {
    const clip = new Blob([new Uint8Array(pcmToWav(pcm, sampleRate))], { type: 'audio/wav' })
    const form = new FormData()
    form.set('file', clip, 'clip.wav')
    form.set('model', GROQ_MODEL)
    form.set('response_format', 'json')
    if (this.language) form.set('language', this.language)

    const response = await fetch(this.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(this.timeoutMs),
    })
    if (!response.ok) throw await toProviderError('Groq', response)
    const body = (await response.json()) as GroqResponse
    return body.text ?? ''
  }
}
