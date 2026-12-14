/** Used when the matching environment variable is unset or not a positive whole number. */
export const DEFAULT_PORT = 8080
export const DEFAULT_MAX_TALK_MS = 30_000
export const DEFAULT_HISTORY_LIMIT = 200

/** How often the gateway pings every client. */
export const HEARTBEAT_MS = 15_000

/** About two seconds of audio. A listener with more than this queued loses frames. */
export const MAX_BUFFERED_BYTES = 64 * 1024
