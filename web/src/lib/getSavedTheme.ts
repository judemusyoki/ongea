// Lib
import { getPreference } from '@/lib/getPreference'
import { isTheme } from '@/lib/isTheme'

// Constants
import type { Theme } from '@/constants/Theme'
import { DEFAULT_THEME, THEME_PREFERENCE } from '@/constants/themes'

/** The theme chosen on this device, or the default when nothing usable is saved. */
export const getSavedTheme = (): Theme => {
  const saved = getPreference(THEME_PREFERENCE)
  return isTheme(saved) ? saved : DEFAULT_THEME
}
