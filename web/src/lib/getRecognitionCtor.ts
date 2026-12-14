// Types
import type { RecognitionCtor } from '@/types/dictation'

/** The browser's speech recogniser class, under whichever name it has, or undefined (Firefox). */
export const getRecognitionCtor = (): RecognitionCtor | undefined => {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
