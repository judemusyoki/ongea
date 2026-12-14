// React
import { type FC, useState } from 'react'

// Constants
import type { Language } from '@ongea/shared/constants/Language'

type WordsProps = {
  /** The transcript as transcribed. */
  spoken: string
  /** The same words in my reading language, once the translation has arrived. */
  translated: string | undefined
  language: Language | null
}

/** What was said. In my language when a translation has arrived, with the words as spoken one tap away. */
const Words: FC<WordsProps> = ({ spoken, translated, language }) => {
  const [showSpoken, setShowSpoken] = useState(false)

  // Someone already speaking my language comes back unchanged: nothing to mark.
  if (!translated || !language || translated.trim() === spoken.trim()) {
    return <p data-testid='words'>{spoken}</p>
  }

  return (
    <>
      <p lang={language} data-translated='true' data-testid='words'>
        {translated}
      </p>
      {showSpoken && (
        <p className='spoken' data-testid='words-spoken'>
          {spoken}
        </p>
      )}
      <button
        type='button'
        className='link translated'
        aria-expanded={showSpoken}
        data-testid='words-toggle'
        onClick={() => setShowSpoken(!showSpoken)}
      >
        {showSpoken ? 'Hide original' : 'Translated · show original'}
      </button>
    </>
  )
}

export default Words
