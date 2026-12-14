// Constants
import { LEVEL_GAIN } from '@/constants/audio'

/** Loudness of one frame of 16-bit PCM, from 0 to 1, scaled so normal speech fills most of the meter. */
export const measureLevel = (frame: ArrayBuffer): number => {
  const pcm = new Int16Array(frame, 0, Math.floor(frame.byteLength / 2))
  let sum = 0
  for (let i = 0; i < pcm.length; i += 1) sum += pcm[i]! * pcm[i]!
  const rms = Math.sqrt(sum / Math.max(1, pcm.length)) / 0x8000
  return Math.min(1, rms * LEVEL_GAIN)
}
