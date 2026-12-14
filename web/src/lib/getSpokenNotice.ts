// Lib
import { getTalkMode } from '@/lib/getTalkMode'

// Types
import type { State } from '@/types/state'

// Constants
import { TalkMode } from '@/constants/TalkMode'

/**
 * The notice a screen reader should read out, or nothing.
 *
 * A press refused because someone else is talking already has its own tone, and they can be heard
 * talking, so saying it as well would only talk over them. Anything else has no sound of its own.
 */
export const getSpokenNotice = (state: State): string => {
  if (!state.notice || getTalkMode(state) === TalkMode.RECEIVING) return ''
  return state.notice
}
