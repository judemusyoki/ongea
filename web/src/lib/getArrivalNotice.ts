// Lib
import { formatTransmissions } from '@/lib/formatTransmissions'

// Types
import type { State } from '@/types/state'

/**
 * What was said on the channel while I was not on it, as a sentence for a screen reader, or nothing.
 * The marker in the conversation shows the same thing, but nothing reads that out on arriving.
 */
export const getArrivalNotice = (state: State): string => {
  const { missed, summariesEnabled } = state
  if (!missed) return ''
  const when = missed.since ? 'while you were away' : 'before you joined'
  const where = summariesEnabled ? ' The Catch me up button is in the conversation.' : ''
  return `${formatTransmissions(missed.count)} ${when}.${where}`
}
