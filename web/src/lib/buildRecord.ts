// Types
import type { ChannelRecord, RecordLine } from '@/types/record'
import type { State } from '@/types/state'

// Constants
import { SummaryStatus } from '@/constants/SummaryStatus'

/**
 * The conversation as a document: every transmission in the reader's language, with the finished
 * brief if one is on screen. `briefSince` is where that brief starts; null when it covers everything.
 */
export const buildRecord = (state: State, briefSince: number | null): ChannelRecord => {
  const { log, language, translations, summary } = state

  const lines = log.map((entry): RecordLine => {
    const spoken = entry.transcript
    const inMyLanguage = language ? translations[entry.id] : undefined
    // Someone already speaking my language comes back unchanged: that is not a translation.
    const translated = Boolean(spoken && inMyLanguage && inMyLanguage.trim() !== spoken.trim())
    return {
      id: entry.id,
      speaker: entry.speaker.name,
      startedAt: entry.startedAt,
      durationMs: entry.durationMs,
      endReason: entry.endReason,
      words: translated ? inMyLanguage! : spoken || null,
      translated,
    }
  })

  const speakers = new Map(log.map((entry) => [entry.speaker.id, entry.speaker.name]))
  const first = log[0]
  const last = log.at(-1)
  const briefed = summary.status === SummaryStatus.DONE && summary.text.trim() !== ''

  return {
    channel: state.channel,
    from: first ? first.startedAt : null,
    to: last ? last.startedAt + last.durationMs : null,
    speakers: [...speakers.values()],
    language,
    summary: briefed ? { text: summary.text.trim(), since: briefSince || null } : null,
    lines,
  }
}
