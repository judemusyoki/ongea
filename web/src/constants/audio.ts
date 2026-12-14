// Types
import type { Beep } from '@/types/audio'

// Constants
import { Tone } from '@/constants/Tone'

/** The capture worklet is a plain script in `public/`, served as its own file so the audio thread can load it. */
export const WORKLET_URL = `${import.meta.env.BASE_URL}capture-worklet.js`

/** How far ahead incoming audio is scheduled, to absorb network jitter. */
export const JITTER_BUFFER_SEC = 0.12

/** A gap longer than this before the next frame means a new transmission or a network stall. */
export const PLAYHEAD_SLACK_SEC = 0.02

/** How much of the level meter survives each read. */
export const LEVEL_DECAY = 0.86

/** Speech RMS sits well below full scale; scaling it makes normal talking fill most of the meter. */
export const LEVEL_GAIN = 5

export const TONES: Record<Tone, Beep[]> = {
  [Tone.GRANTED]: [{ hz: 1320, at: 0, ms: 60 }],
  [Tone.DENIED]: [
    { hz: 280, at: 0, ms: 110 },
    { hz: 280, at: 0.17, ms: 110 },
  ],
  [Tone.ROGER]: [{ hz: 1040, at: 0, ms: 90 }],
}
