// Lib
import { formatClock } from '@/lib/formatClock'
import { formatDay } from '@/lib/formatDay'
import { formatTransmissions } from '@/lib/formatTransmissions'

// Types
import type { ChannelRecord } from '@/types/record'

/** The line under a record's title: the day, the hours it covers, and how much was said by how many. */
export const describeRecord = (record: ChannelRecord): string => {
  const { from, to, lines, speakers } = record
  const size = `${formatTransmissions(lines.length)} · ${speakers.length} speaker${speakers.length === 1 ? '' : 's'}`
  if (from === null || to === null) return size
  return `${formatDay(from)}, ${formatClock(from)} – ${formatClock(to)} · ${size}`
}
