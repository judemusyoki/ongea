// Types
import type { Transmission } from '@ongea/shared/types'

export type SummaryRequest = {
  channel: string
  /** Name of the person asking, so the summary can flag what concerns them. */
  listener: string
  /** Transcribed transmissions, oldest first. */
  transmissions: Transmission[]
}

export type Summarizer = {
  /** Streams the summary through `onDelta`; resolves when it is complete. */
  summarize(
    request: SummaryRequest,
    onDelta: (text: string) => void,
    signal: AbortSignal,
  ): Promise<void>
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
