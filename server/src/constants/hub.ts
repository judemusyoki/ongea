// Constants
import { AUDIO } from '@ongea/shared/constants/Audio'

/** Bytes of audio per millisecond: two bytes a sample at the shared sample rate. */
export const BYTES_PER_MS = (AUDIO.sampleRate * 2) / 1000

export const CHANNEL_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/
export const NAME_MAX_CHARS = 32
export const TRANSCRIPT_MAX_CHARS = 2000

/** Transmissions sent to someone when they join. */
export const HISTORY_ON_JOIN = 50

/** Most transmissions handed to the summariser in one request. */
export const SUMMARY_MAX_TRANSMISSIONS = 200

/** Clips shorter than this are button taps, not speech. */
export const MIN_TRANSCRIBE_MS = 300
