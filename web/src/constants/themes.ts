// Constants
import { Theme } from '@/constants/Theme'

/** The themes in the order the switch shows them, with the label on each segment. */
export const THEMES: { id: Theme; label: string }[] = [
  { id: Theme.DARK, label: 'Dark' },
  { id: Theme.LIGHT, label: 'Light' },
  { id: Theme.RETRO, label: '90s' },
  // The look the app shipped with first: plain panels, no moving background.
  { id: Theme.BASIC, label: 'Basic' },
]

/** The theme for someone who has never picked one. `index.html` applies the same default before the first paint. */
export const DEFAULT_THEME = Theme.DARK

/** The preference that holds the chosen theme. `index.html` reads the same key. */
export const THEME_PREFERENCE = 'theme'
