// Types
import type { Transmission } from '@ongea/shared/types'
import type { Missed } from '@/types/state'

/** Where in the log the stretch I was away for begins: the index of its first entry, the log's length if nothing came after, or -1 with no gap. */
export const findGapIndex = (log: Transmission[], gap: Missed | null): number => {
  if (!gap) return -1
  const firstMissed = log.findIndex((entry) => entry.startedAt > gap.since)
  return firstMissed === -1 ? log.length : firstMissed
}
