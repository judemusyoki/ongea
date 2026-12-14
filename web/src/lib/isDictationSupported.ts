// Lib
import { getRecognitionCtor } from '@/lib/getRecognitionCtor'

/** Whether this browser can turn speech into text itself. */
export const isDictationSupported = (): boolean => {
  return Boolean(getRecognitionCtor())
}
