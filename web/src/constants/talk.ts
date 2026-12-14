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

/** The conversation keeps following new entries while it is scrolled this close to its end, in pixels. */
export const FOLLOW_SLACK_PX = 48

/** Space left above the "You were away" marker when the conversation is scrolled to it, in pixels. */
export const GAP_MARGIN_PX = 8

/** A click this soon after a hold ended is the browser finishing that hold, not a new press, in milliseconds. */
export const CLICK_AFTER_HOLD_MS = 400

/** Seconds before the talk limit at which a screen reader says time is nearly up. */
export const TALK_WARNING_S = 5
