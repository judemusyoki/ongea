// Lib
import { formatTime } from '@/lib/formatTime'

// Types
import type { SummaryRequest } from '@/types/ai'

/** The user message sent to the model: who is asking, the time, and the missed transmissions. */
export const buildSummaryPrompt = (request: SummaryRequest, now: number): string => {
  const lines = request.transmissions.map(
    (t) => `[${formatTime(t.startedAt)}] ${t.speaker.name}: ${t.transcript ?? ''}`,
  )
  return [
    `Channel: ${request.channel}`,
    `Listener: ${request.listener}`,
    `Time now: ${formatTime(now)} UTC`,
    '',
    'Missed transmissions:',
    ...lines,
  ].join('\n')
}
