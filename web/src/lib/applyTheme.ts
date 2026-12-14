// Constants
import type { Theme } from '@/constants/Theme'

/** Puts the theme on the page, where the stylesheet reads it. */
export const applyTheme = (theme: Theme): void => {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
  }
}
