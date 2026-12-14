// Constants
import type { Language } from '@ongea/shared/constants/Language'
import type { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'

/** One transmission as the saved record shows it. */
export type RecordLine = {
  id: string
  speaker: string
  /** Unix epoch milliseconds. */
  startedAt: number
  durationMs: number
  endReason: ReleaseReason
  /** In the reader's language once a translation has arrived. Null when nothing was transcribed. */
  words: string | null
  translated: boolean
}

/** The AI brief that was on screen when the record was saved. */
export type RecordSummary = {
  text: string
  /** Where the brief starts, in epoch milliseconds. Null when it covers the whole conversation. */
  since: number | null
}

/** A conversation as a document: what `Printout` lays out for paper and `formatRecord` writes as text. */
export type ChannelRecord = {
  channel: string
  /** When the first transmission started. Null for an empty log. */
  from: number | null
  /** When the last transmission ended. Null for an empty log. */
  to: number | null
  /** Everyone who spoke, in the order they first did. */
  speakers: string[]
  /** The language the transcript is read in. Null for "as spoken". */
  language: Language | null
  summary: RecordSummary | null
  lines: RecordLine[]
}
