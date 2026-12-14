// Lib
import { getTalkMode } from '@/lib/getTalkMode'

// Types
import type { State } from '@/types/state'

// Constants
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkMode } from '@/constants/TalkMode'

/** The one-line status under the talk button. A notice, when there is one, takes its place. */
export const getStatusLine = (state: State): string => {
  if (state.notice) return state.notice
  switch (getTalkMode(state)) {
    case TalkMode.OFFLINE:
      return state.connection === ConnectionStatus.CONNECTING
        ? 'Connecting…'
        : 'Connection lost. Reconnecting…'
    case TalkMode.LIVE:
      return 'You are on air. Let go when you are done.'
    case TalkMode.REQUESTING:
      return 'Asking for the channel…'
    case TalkMode.RECEIVING:
      return `${state.floor?.holder.name ?? 'Someone'} is talking`
    case TalkMode.NO_MIC:
      return 'Microphone blocked. You can listen, but not talk.'
    case TalkMode.IDLE:
      return 'Channel clear'
  }
}
