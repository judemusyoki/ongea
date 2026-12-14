// Types
import type { State } from '@/types/state'

// Constants
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { Screen } from '@/constants/Screen'
import { DEFAULT_MAX_TALK_MS } from '@/constants/store'
import { SummaryStatus } from '@/constants/SummaryStatus'
import { TalkPhase } from '@/constants/TalkPhase'

/** The state before joining anything: the join screen, nothing connected. */
export const createInitialState = (): State => {
  return {
    screen: Screen.JOIN,
    connection: ConnectionStatus.CONNECTING,
    userId: null,
    name: '',
    channel: '',
    maxTalkMs: DEFAULT_MAX_TALK_MS,
    summariesEnabled: false,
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
