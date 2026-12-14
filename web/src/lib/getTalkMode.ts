// Types
import type { State } from '@/types/state'

// Constants
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkMode } from '@/constants/TalkMode'
import { TalkPhase } from '@/constants/TalkPhase'

/** What the talk button should show for the current state. */
export const getTalkMode = (state: State): TalkMode => {
  if (state.connection !== ConnectionStatus.ONLINE) return TalkMode.OFFLINE
  if (state.talk === TalkPhase.LIVE || state.talk === TalkPhase.CLOSING) return TalkMode.LIVE
  if (state.talk === TalkPhase.REQUESTING) return TalkMode.REQUESTING
  if (state.floor && !state.floor.mine) return TalkMode.RECEIVING
  if (!state.micReady) return TalkMode.NO_MIC
  return TalkMode.IDLE
}
