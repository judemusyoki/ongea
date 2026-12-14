// Lib
import { formatClock } from '@/lib/formatClock'

// Types
import type { RecordSummary } from '@/types/record'

/** The heading over a record's brief, saying how much of the conversation it covers. */
export const getSummaryTitle = (summary: RecordSummary): string => {
  return summary.since === null
    ? 'Summary of the whole conversation'
    : `Summary since ${formatClock(summary.since)}`
}
