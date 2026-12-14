// Constants
import { Language } from '@ongea/shared/constants/Language'

/** What each language is called: in the "Read in" menu, and in the prompts that ask a model to write in it. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  [Language.ENGLISH]: 'English',
  [Language.SWAHILI]: 'Swahili',
  [Language.DANISH]: 'Danish',
  [Language.GERMAN]: 'German',
  [Language.FRENCH]: 'French',
  [Language.SPANISH]: 'Spanish',
  [Language.PORTUGUESE]: 'Portuguese',
  [Language.ITALIAN]: 'Italian',
  [Language.DUTCH]: 'Dutch',
  [Language.SWEDISH]: 'Swedish',
  [Language.NORWEGIAN]: 'Norwegian',
  [Language.FINNISH]: 'Finnish',
  [Language.POLISH]: 'Polish',
  [Language.ARABIC]: 'Arabic',
  [Language.HINDI]: 'Hindi',
  [Language.CHINESE]: 'Chinese (Simplified)',
  [Language.JAPANESE]: 'Japanese',
}
