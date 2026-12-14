// Constants
import { PREFERENCE_PREFIX } from '@/constants/store'

/** Saves a preference. Never throws: if storage is blocked the value is simply not kept. */
export const savePreference = (key: string, value: string): void => {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(`${PREFERENCE_PREFIX}${key}`, value)
  } catch {
    // Not worth telling anyone.
  }
}
