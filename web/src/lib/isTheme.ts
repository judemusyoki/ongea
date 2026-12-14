// Constants
import { Theme } from '@/constants/Theme'

const THEME_IDS: readonly unknown[] = Object.values(Theme)

/** True when the value is the id of one of the themes. */
export const isTheme = (value: unknown): value is Theme => {
  return THEME_IDS.includes(value)
}
