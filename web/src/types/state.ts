// Types
import type { Member, Transmission } from '@ongea/shared/types'

// Constants
import type { Language } from '@ongea/shared/constants/Language'
import type { ConnectionStatus } from '@/constants/ConnectionStatus'
import type { Screen } from '@/constants/Screen'
import type { SummaryStatus } from '@/constants/SummaryStatus'
import type { TalkPhase } from '@/constants/TalkPhase'
import type { Theme } from '@/constants/Theme'

/** Who is talking right now. */
export type Floor = {
  holder: Member
  transmissionId: string
  /** Server clock; used for the log. */
  startedAt: number
  /** This browser's clock; used for the countdown. */
  receivedAt: number
  mine: boolean
}

/** The AI catch-up brief, as it streams in. */
export type Summary = {
  status: SummaryStatus
  text: string
  count: number
  error: string | null
}

/** Transmissions logged since I was last on this channel. */
export type Missed = {
  since: number
  count: number
}

/** Everything the UI renders from. Owned by the store; React reads it through `useOngea`. */
export type State = {
  screen: Screen
  /** The look chosen on this device. */
  theme: Theme
  connection: ConnectionStatus
  userId: string | null
  name: string
  channel: string
  maxTalkMs: number
  summariesEnabled: boolean
  /** True when the server can translate transcripts. */
  translationsEnabled: boolean
  /** The language I read transcripts in. Null shows them as spoken. */
  language: Language | null
  /** Transcripts in my language, by transmission id. An entry without one shows as spoken. */
  translations: Record<string, string>
  /** True when the server expects each speaker's browser to supply the transcript. */
  clientTranscribes: boolean
  canDictate: boolean
  micReady: boolean
  members: Member[]
  log: Transmission[]
  /** Ids of logged transmissions whose transcript is still expected. */
  transcribing: string[]
  floor: Floor | null
  talk: TalkPhase
  /** Live transcript of what I am saying right now. */
  caption: string
  notice: string | null
  joinError: string | null
  summary: Summary
  missed: Missed | null
}
