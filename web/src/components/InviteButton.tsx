// React
import { type FC, useState } from 'react'

// Constants
import { COPIED_MS } from '@/constants/talk'

/** Copies the page address, which names the channel, so it can be sent to someone. */
const InviteButton: FC = () => {
  const [copied, setCopied] = useState(false)
  const [blocked, setBlocked] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      setBlocked(false)
      setCopied(true)
      window.setTimeout(() => setCopied(false), COPIED_MS)
    } catch {
      // Clipboard blocked: the address bar has the same link.
      setBlocked(true)
      window.setTimeout(() => setBlocked(false), COPIED_MS)
    }
  }

  return (
    <>
      <button
        type='button'
        className='chip invite'
        data-testid='invite-button'
        onClick={() => void copy()}
      >
        {copied ? (
          'Link copied'
        ) : (
          <>
            {/* The middle word is dropped on a narrow phone, where the header is short of room. */}
            Copy <span className='invite-word'>invite </span>link
          </>
        )}
      </button>
      {/* The button changing its words is not read out, so a screen reader is told what happened. */}
      <span className='sr-only' role='status' data-testid='invite-status'>
        {copied ? 'Link copied' : blocked ? 'Could not copy. The link is in the address bar.' : ''}
      </span>
    </>
  )
}

export default InviteButton
