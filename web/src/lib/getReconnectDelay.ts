// Constants
import { RECONNECT_BASE_MS, RECONNECT_JITTER_MS, RECONNECT_MAX_MS } from '@/constants/store'

/** How long to wait before reconnect attempt number `retries` (0 for the first): doubling, capped, plus jitter. */
export const getReconnectDelay = (retries: number): number => {
  return (
    Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** retries) +
    Math.random() * RECONNECT_JITTER_MS
  )
}
