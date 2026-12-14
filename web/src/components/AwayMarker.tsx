// React
import type { FC } from 'react'

// Lib
import { formatTransmissions } from '@/lib/formatTransmissions'

// Types
import type { Missed } from '@/types/state'

// Constants
import { SummaryStatus } from '@/constants/SummaryStatus'

type AwayMarkerProps = {
  /** The stretch of the conversation I was not here for. */
  gap: Missed
  /** The time I was last here, already formatted. */
  sinceText: string
  summariesEnabled: boolean
  status: SummaryStatus
  /** A brief of this gap has been asked for at least once. */
  briefed: boolean
  disabled: boolean
  onBrief: () => void
  /** Present while the missed entries are still marked unread. */
  onDismiss?: () => void
}

/** Sits in the conversation at the point where I stopped listening, with the catch-up button on it. */
const AwayMarker: FC<AwayMarkerProps> = ({
  gap,
  sinceText,
  summariesEnabled,
  status,
  briefed,
  disabled,
  onBrief,
  onDismiss,
}) => {
  const transmissions = formatTransmissions(gap.count)
  const streaming = status === SummaryStatus.STREAMING

  return (
    <li className='away' data-testid='away-marker'>
      <div className='away-text'>
        <strong>{gap.since ? 'You were away' : 'Before you joined'}</strong>
        <span className='away-count' data-testid='away-count'>
          {gap.since
            ? `${transmissions} since ${sinceText}`
            : `${transmissions} already on this channel`}
        </span>
        {!summariesEnabled && (
          <span className='away-off' data-testid='summaries-off-hint'>
            AI briefs are off on this server.
          </span>
        )}
      </div>
      <div className='away-actions'>
        {onDismiss && !streaming && (
          <button type='button' className='link' data-testid='dismiss-missed' onClick={onDismiss}>
            Dismiss
          </button>
        )}
        {summariesEnabled && (
          <button
            type='button'
            className='primary'
            data-testid='catch-up-button'
            disabled={disabled}
            onClick={onBrief}
          >
            {streaming && briefed
              ? 'Writing your brief…'
              : briefed
                ? 'Brief me again'
                : 'Catch me up'}
          </button>
        )}
      </div>
    </li>
  )
}

export default AwayMarker
