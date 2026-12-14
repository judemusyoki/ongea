// Types
import type { Speech } from '@/types/ai'

// Constants
import { AUDIO } from '@ongea/shared/constants/Audio'
import { BYTES_PER_MS } from '@/constants/hub'
import { PROBE_CLIP_MS } from '@/constants/speech'

/**
 * Returns the configured provider if a one-second silent clip goes through it, else null.
 * The check is the same call real traffic makes, so a bad key is found at startup and the
 * server can fall back to browser transcripts instead of promising ones that never arrive.
 */
export const startSpeech = async (
  speech: Speech | null,
  onUnavailable: (provider: string, reason: string) => void = () => {},
): Promise<Speech | null> => {
  if (!speech) return null
  try {
    await speech.transcriber.transcribe(
      Buffer.alloc(PROBE_CLIP_MS * BYTES_PER_MS),
      AUDIO.sampleRate,
    )
    return speech
  } catch (error) {
    onUnavailable(speech.provider, error instanceof Error ? error.message : String(error))
    return null
  }
}
