// Types
import type { Transmission } from '@ongea/shared/types'

// Constants
import type { Language } from '@ongea/shared/constants/Language'
import type { SpeechProvider } from '@/constants/SpeechProvider'

export type SummaryRequest = {
  channel: string
  /** Name of the person asking, so the summary can flag what concerns them. */
  listener: string
  /** Transcribed transmissions, oldest first. */
  transmissions: Transmission[]
  /** The language the listener reads, by name. Left out, the brief follows the language of the transmissions. */
  language?: string
}

export type Summarizer = {
  /** Streams the summary through `onDelta`; resolves when it is complete. */
  summarize(
    request: SummaryRequest,
    onDelta: (text: string) => void,
    signal: AbortSignal,
  ): Promise<void>
}

export type Translator = {
  /** One transcript in, the same words in `language` out. */
  translate(text: string, language: Language): Promise<string>
}

/**
 * Speech-to-text seam. Push-to-talk hands us one complete utterance per
 * transmission, so a transcriber only ever sees a whole clip: no streaming and
 * no silence detection needed.
 */
export type Transcriber = {
  /** `pcm` is mono signed 16-bit little-endian audio at `sampleRate`. */
  transcribe(pcm: Buffer, sampleRate: number): Promise<string>
}

export type DeepgramOptions = {
  apiKey: string
  /** A language code such as `en` or `de`, or `multi` for mixed speech. Deepgram's default is English. */
  language?: string
  baseUrl?: string
  timeoutMs?: number
}

export type GroqOptions = {
  apiKey: string
  /** An ISO-639-1 code such as `en` or `sw`. Left out, the model works the language out itself. */
  language?: string
  baseUrl?: string
  timeoutMs?: number
}

export type GeminiOptions = {
  apiKey: string
  /** BCP-47 codes such as `en-US` or `sw-KE`. Left out, the model detects the language and follows speakers who switch. */
  languages?: string[]
  baseUrl?: string
  timeoutMs?: number
}

/** The part of Deepgram's reply that holds the transcript. */
export type DeepgramResponse = {
  results?: { channels?: { alternatives?: { transcript?: string }[] }[] }
}

/** The part of Groq's reply that holds the transcript. */
export type GroqResponse = {
  text?: string
}

/** The part of Gemini's reply that holds the transcript, which may come in several pieces. */
export type GeminiInteraction = {
  status?: string
  steps?: { content?: { type?: string; text?: string }[] }[]
}

/** The environment variables that configure speech-to-text. */
export type SpeechEnv = {
  GROQ_API_KEY?: string
  GROQ_LANGUAGE?: string
  DEEPGRAM_API_KEY?: string
  DEEPGRAM_LANGUAGE?: string
  GEMINI_API_KEY?: string
  GEMINI_LANGUAGE?: string
}

/** A configured speech-to-text provider. */
export type Speech = {
  provider: SpeechProvider
  transcriber: Transcriber
}
