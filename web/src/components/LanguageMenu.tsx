// React
import type { FC } from 'react'

// Lib
import { isLanguage } from '@/lib/isLanguage'

// Store
import { store } from '@/store/store'

// Constants
import { Language } from '@ongea/shared/constants/Language'
import { LANGUAGE_NAMES } from '@ongea/shared/constants/LanguageNames'

type LanguageMenuProps = {
  /** The language chosen now; null for "as spoken". */
  language: Language | null
}

/** Picks the language transcripts and briefs are read in. "As spoken" leaves them alone. */
const LanguageMenu: FC<LanguageMenuProps> = ({ language }) => {
  return (
    <label className='read-in'>
      <span>Read in</span>
      <select
        value={language ?? ''}
        data-testid='language-menu'
        onChange={(event) =>
          store.setLanguage(isLanguage(event.target.value) ? event.target.value : null)
        }
      >
        <option value=''>As spoken</option>
        {Object.values(Language).map((code) => (
          <option key={code} value={code}>
            {LANGUAGE_NAMES[code]}
          </option>
        ))}
      </select>
    </label>
  )
}

export default LanguageMenu
