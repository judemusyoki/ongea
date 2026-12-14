// React
import { type FC, useState } from 'react'

// Constants
import { COPIED_MS } from '@/constants/talk'

/** Copies the page address, which names the channel, so it can be sent to someone. */
const InviteButton: FC = () => {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), COPIED_MS)
    } catch {
      // Clipboard blocked: the address bar has the same link.
    }
  }

  return (
    <button type='button' className='ghost' data-testid='invite-button' onClick={() => void copy()}>
      {copied ? 'Link copied' : 'Copy invite link'}
    </button>
  )
}

export default InviteButton
