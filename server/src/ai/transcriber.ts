/**
 * Speech-to-text seam. Push-to-talk hands us one complete utterance per
 * transmission, so a transcriber only ever sees a whole clip: no streaming and
 * no silence detection needed.
 */
export interface Transcriber {
  /** `pcm` is mono signed 16-bit little-endian audio at `sampleRate`. */
  transcribe(pcm: Buffer, sampleRate: number): Promise<string>;
}
