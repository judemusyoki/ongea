// React
import type { FC } from 'react'

// Types
import type { Summary } from '@/types/state'

// Constants
import { SummaryStatus } from '@/constants/SummaryStatus'

type BriefProps = {
  summary: Summary
}

/** The AI brief, shown in the conversation where it was asked for. */
const Brief: FC<BriefProps> = ({ summary }) => {
  const streaming = summary.status === SummaryStatus.STREAMING

  return (
    // What is added in here is read out: the wait, then the finished brief.
    <li className='brief' aria-live='polite' data-testid='brief'>
      <span className='brief-label'>Brief for you</span>
      {summary.text && (
        <p
          // While it arrives a few words at a time it is kept from screen readers, which would read
          // every piece. Whole, it becomes a new element, so it is read once from the top.
          key={streaming ? 'arriving' : 'whole'}
          className='brief-text'
          aria-hidden={streaming ? 'true' : undefined}
          data-streaming={streaming ? 'true' : undefined}
          data-testid='brief-text'
        >
          {summary.text}
        </p>
      )}
      {streaming && !summary.text && (
        <p className='brief-wait' data-testid='brief-wait'>
          Reading what was said…
        </p>
      )}
      {summary.status === SummaryStatus.DONE && summary.count === 0 && (
        <p className='brief-wait' data-testid='brief-empty'>
          Nothing transcribed to summarise.
        </p>
      )}
      {summary.status === SummaryStatus.ERROR && (
        <p className='error' role='alert' data-testid='summary-error'>
          {summary.error}
        </p>
      )}
    </li>
  )
}

export default Brief
