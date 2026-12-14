// Constants
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'

/** What the record says about a transmission that did not end with the speaker letting go. */
export const END_NOTES: Partial<Record<ReleaseReason, string>> = {
  [ReleaseReason.TIMEOUT]: 'cut off at limit',
  [ReleaseReason.DISCONNECTED]: 'lost connection',
}

/** Stands in for the words of a transmission that was never transcribed. */
export const NO_TRANSCRIPT = 'Voice only, no transcript'

/** How long a saved file's address is kept after the browser has been handed it. */
export const REVOKE_AFTER_MS = 10_000
