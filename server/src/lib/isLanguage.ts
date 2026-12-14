// Constants
import { Language } from '@ongea/shared/constants/Language'

const CODES: readonly unknown[] = Object.values(Language)

/** True when the value is one of the language codes on the shared list. */
export const isLanguage = (value: unknown): value is Language => {
  return CODES.includes(value)
}
