// Lib
import { describeRecord } from '@/lib/describeRecord'
import { formatClock } from '@/lib/formatClock'
import { formatSeconds } from '@/lib/formatSeconds'
import { getSummaryTitle } from '@/lib/getSummaryTitle'

// Types
import type { ChannelRecord } from '@/types/record'

// Constants
import { LANGUAGE_NAMES } from '@ongea/shared/constants/LanguageNames'
import { END_NOTES, NO_TRANSCRIPT } from '@/constants/record'

/** A record as plain text, one transmission per line, for the text-file download. */
export const formatRecord = (record: ChannelRecord): string => {
  const head = [`Ongea Sasa · channel ${record.channel}`, describeRecord(record)]
  if (record.speakers.length > 0) head.push(`Speakers: ${record.speakers.join(', ')}`)
  if (record.language) {
    head.push(`Read in ${LANGUAGE_NAMES[record.language]}; translated lines are marked.`)
  }

  const lines = record.lines.map((line) => {
    const notes = [formatSeconds(line.durationMs), END_NOTES[line.endReason]]
    if (line.translated) notes.push('translated')
    const about = notes.filter(Boolean).join(', ')
    return `[${formatClock(line.startedAt)}] ${line.speaker} (${about}): ${line.words ?? `(${NO_TRANSCRIPT})`}`
  })

  const parts = [head.join('\n')]
  if (record.summary) parts.push(`${getSummaryTitle(record.summary)}\n${record.summary.text}`)
  parts.push(['Transcript', ...lines].join('\n'))
  return `${parts.join('\n\n')}\n`
}
