// Constants
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'

/** How long the mic stays open after the button is released, so the last word is not clipped. */
export const HANG_MS = 150

/** How long a notice ("Alice is talking") stays in the status line. */
export const NOTICE_MS = 3_000

/** How long an entry reads "Transcribing…" before it is shown as voice only. */
export const SERVER_TRANSCRIPT_WAIT_MS = 12_000
export const BROWSER_TRANSCRIPT_WAIT_MS = 3_000

/** One second of audio buffered while waiting for the floor. */
export const MAX_PENDING_FRAMES = 25

export const CHANNEL_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/
export const CHANNEL_MAX_CHARS = 32
export const NAME_MAX_CHARS = 32

/** The channel offered on the join screen to someone with no link and no history. */
export const DEFAULT_CHANNEL = 'ops'

/** Assumed until the server's `welcome` says otherwise. */
export const DEFAULT_MAX_TALK_MS = 30_000

/** Reconnect waits double from the base up to the cap, plus jitter so a server restart is not met by every client at once. */
export const RECONNECT_BASE_MS = 500
export const RECONNECT_MAX_MS = 8_000
export const RECONNECT_JITTER_MS = 300

/** Prefix for everything this app keeps in localStorage. */
export const PREFERENCE_PREFIX = 'ongea:'

/** The preference that holds the reading language: a language code, or empty for "as spoken". */
export const LANGUAGE_PREFERENCE = 'language'

/** Server errors that belong in the catch-up panel instead of the status line. */
export const SUMMARY_ERRORS: ErrorCode[] = [
  ErrorCode.AI_UNAVAILABLE,
  ErrorCode.SUMMARY_BUSY,
  ErrorCode.SUMMARY_FAILED,
]
