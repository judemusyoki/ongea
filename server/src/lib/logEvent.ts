// Types
import type { LogEvent } from '@/types/hub'

/** Writes one JSON log line to stdout. */
export const logEvent: LogEvent = (event, data = {}) => {
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...data }))
}
