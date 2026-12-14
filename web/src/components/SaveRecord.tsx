// React
import { type FC, useEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'

// Lib
import { buildRecord } from '@/lib/buildRecord'
import { downloadText } from '@/lib/downloadText'
import { formatRecord } from '@/lib/formatRecord'
import { getRecordName } from '@/lib/getRecordName'

// Components
import Printout from '@/components/Printout'

// Types
import type { State } from '@/types/state'

type SaveRecordProps = {
  state: State
  /** Where the brief on screen starts, in epoch milliseconds; null when it covers the whole conversation. */
  briefSince: number | null
}

/** Saves the conversation as a document: a PDF through the browser's print dialog, or a text file. */
const SaveRecord: FC<SaveRecordProps> = ({ state, briefSince }) => {
  // The printout is only built once it is first wanted: by the button here, or by the browser's own Print.
  const [wanted, setWanted] = useState(false)
  const [saved, setSaved] = useState('')
  // The page title while the print dialog borrows it for the file name.
  const title = useRef<string | null>(null)

  useEffect(() => {
    // Synchronously, so the printout is on the page before the browser lays it out for paper.
    const want = () => flushSync(() => setWanted(true))
    const restoreTitle = () => {
      if (title.current !== null) document.title = title.current
      title.current = null
    }
    window.addEventListener('beforeprint', want)
    window.addEventListener('afterprint', restoreTitle)
    return () => {
      window.removeEventListener('beforeprint', want)
      window.removeEventListener('afterprint', restoreTitle)
      restoreTitle()
    }
  }, [])

  const empty = state.log.length === 0
  const name = () => getRecordName(state.channel, Date.now())

  const print = () => {
    flushSync(() => setWanted(true))
    // "Save as PDF" in the print dialog names the file after the page.
    title.current ??= document.title
    document.title = name()
    setSaved('')
    window.print()
  }

  const download = () => {
    const fileName = `${name()}.txt`
    downloadText(fileName, formatRecord(buildRecord(state, briefSince)))
    setSaved(`Saved as ${fileName}`)
  }

  return (
    <div className='convo-save' data-testid='save-record'>
      <button
        type='button'
        className='link'
        title='Opens the print dialog. Choose "Save as PDF" there.'
        data-testid='save-pdf'
        disabled={empty}
        onClick={print}
      >
        Save as PDF
      </button>
      <button
        type='button'
        className='link'
        data-testid='save-text'
        disabled={empty}
        onClick={download}
      >
        Save as text
      </button>
      {/* Where the file went: shown, and read out by a screen reader. */}
      <span className='convo-saved' aria-live='polite' data-testid='save-status'>
        {saved}
      </span>
      {/* Outside the app's own element, so on paper the app can be hidden and this left alone. */}
      {wanted && createPortal(<Printout record={buildRecord(state, briefSince)} />, document.body)}
    </div>
  )
}

export default SaveRecord
