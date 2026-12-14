// Lib
import { getTalkMode } from '@/lib/getTalkMode'

// Types
import type { State } from '@/types/state'
import type { ChannelStatus } from '@/types/status'

// Constants
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { TalkMode } from '@/constants/TalkMode'

/** The big line above the talk button and the line under it. A notice, when there is one, takes the second line. */
export const getChannelStatus = (state: State): ChannelStatus => {
  const mode = getTalkMode(state)
  const talker = state.floor?.holder.name ?? 'Someone'
  const lines = ((): Omit<ChannelStatus, 'alert'> => {
    switch (mode) {
      case TalkMode.OFFLINE:
        return state.connection === ConnectionStatus.CONNECTING
          ? { headline: 'Connecting…', detail: 'Reaching the channel.' }
          : { headline: 'Reconnecting…', detail: 'Connection lost. Trying again.' }
      case TalkMode.LIVE:
        return {
          headline: 'You are on air',
          detail: 'Everyone hears you. Let go when you are done.',
        }
      case TalkMode.REQUESTING:
        return { headline: 'Asking for the channel…', detail: 'Keep holding.' }
      case TalkMode.RECEIVING:
        return {
          headline: `${talker} is talking`,
          detail: `You are listening. The channel frees up when ${talker} lets go.`,
        }
      case TalkMode.NO_MIC:
        return { headline: 'Microphone blocked', detail: 'You can listen, but not talk.' }
      case TalkMode.IDLE:
        return { headline: 'Channel clear', detail: 'Hold the button to talk to everyone.' }
    }
  })()
  if (!state.notice) return { ...lines, alert: false }
  // Refused because someone else has the channel: say what to do instead of repeating who is talking.
  const detail =
    mode === TalkMode.RECEIVING
      ? `${talker} has the channel. Wait until they finish.`
      : state.notice
  return { headline: lines.headline, detail, alert: true }
}
