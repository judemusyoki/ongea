// Constants
import { TalkMode } from '@/constants/TalkMode'

/** The large text on the talk button. */
export const TALK_LABELS: Record<TalkMode, string> = {
  [TalkMode.LIVE]: 'On air',
  [TalkMode.REQUESTING]: 'Calling',
  [TalkMode.RECEIVING]: 'Listening',
  [TalkMode.OFFLINE]: 'Offline',
  [TalkMode.NO_MIC]: 'No mic',
  [TalkMode.IDLE]: 'Hold to talk',
}

/** How often the seconds-left countdown re-reads the clock. */
export const COUNTDOWN_TICK_MS = 250

/** How long "Link copied" shows on the invite button. */
export const COPIED_MS = 1_500
