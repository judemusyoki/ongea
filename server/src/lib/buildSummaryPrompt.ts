// Lib
import { formatTime } from '@/lib/formatTime'

// Types
import type { SummaryRequest } from '@/types/ai'

/** The user message sent to the model: who is asking, the time, the language to write in if they chose one, and the missed transmissions. */
export const buildSummaryPrompt = (request: SummaryRequest, now: number): string => {
  const lines = request.transmissions.map(
    (t) => `[${formatTime(t.startedAt)}] ${t.speaker.name}: ${t.transcript ?? ''}`,
  )
  return [
    `Channel: ${request.channel}`,
    `Listener: ${request.listener}`,
    `Time now: ${formatTime(now)} UTC`,
    ...(request.language ? [`Write in: ${request.language}`] : []),
    '',
    'Missed transmissions:',
    ...lines,
  ].join('\n')
}
