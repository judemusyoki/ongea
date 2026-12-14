// Lib
import { getPreference } from '@/lib/getPreference'
import { isLanguage } from '@/lib/isLanguage'

// Constants
import type { Language } from '@ongea/shared/constants/Language'
import { LANGUAGE_PREFERENCE } from '@/constants/store'

/** The reading language chosen on this device, or null for "as spoken" (nothing saved, or something no longer on the list). */
export const getSavedLanguage = (): Language | null => {
  const saved = getPreference(LANGUAGE_PREFERENCE)
  return isLanguage(saved) ? saved : null
}
