// Constants
import { PREFERENCE_PREFIX } from '@/constants/store'

/** Reads a saved preference. Never throws: private browsing and blocked storage read as "nothing saved". */
export const getPreference = (key: string): string | null => {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(`${PREFERENCE_PREFIX}${key}`)
  } catch {
    return null
  }
}
