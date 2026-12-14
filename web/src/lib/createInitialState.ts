// Lib
import { getSavedLanguage } from '@/lib/getSavedLanguage'
import { getSavedTheme } from '@/lib/getSavedTheme'

// Types
import type { State } from '@/types/state'

// Constants
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { Screen } from '@/constants/Screen'
import { DEFAULT_MAX_TALK_MS } from '@/constants/store'
import { SummaryStatus } from '@/constants/SummaryStatus'
import { TalkPhase } from '@/constants/TalkPhase'

/** The state before joining anything: the join screen, nothing connected, the theme and reading language as last chosen. */
export const createInitialState = (): State => {
  return {
    screen: Screen.JOIN,
    theme: getSavedTheme(),
    connection: ConnectionStatus.CONNECTING,
    userId: null,
    name: '',
    channel: '',
    maxTalkMs: DEFAULT_MAX_TALK_MS,
    summariesEnabled: false,
    translationsEnabled: false,
    language: getSavedLanguage(),
    translations: {},
    clientTranscribes: false,
    canDictate: false,
    micReady: false,
    members: [],
    log: [],
    transcribing: [],
    floor: null,
    talk: TalkPhase.IDLE,
    caption: '',
    notice: null,
    joinError: null,
    summary: { status: SummaryStatus.IDLE, text: '', count: 0, error: null },
    missed: null,
  }
}
