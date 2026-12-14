// React
import type { FC } from 'react'

// Store
import { store } from '@/store/store'

// Types
import type { State } from '@/types/state'

// Constants
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { SummaryStatus } from '@/constants/SummaryStatus'

type CatchUpProps = {
  state: State
}

const CatchUp: FC<CatchUpProps> = ({ state }) => {
  const { summary, missed, summariesEnabled, log } = state
  const streaming = summary.status === SummaryStatus.STREAMING
  const hasTranscripts = log.some((entry) => entry.transcript)
  const buttonLabel = streaming
    ? 'Writing your brief…'
    : missed
      ? 'Brief me on what I missed'
      : 'Summarise the log'

  return (
    <section className='panel catchup' aria-label='AI catch-up' data-testid='catch-up'>
      <header className='panel-head'>
        <h2>Catch me up</h2>
        {missed && (
          <span className='badge' data-testid='missed-badge'>
            {missed.count} missed
            <button
              type='button'
              className='link'
              data-testid='dismiss-missed'
              onClick={() => store.markSeen()}
            >
              Dismiss
            </button>
          </span>
        )}
      </header>

      {!summariesEnabled ? (
        <p className='hint' data-testid='summaries-off-hint'>
          AI summaries are off on this server. Add an Anthropic API key and restart it.
        </p>
      ) : (
        <>
          <button
            type='button'
            className='primary'
            data-testid='catch-up-button'
            disabled={streaming || !hasTranscripts || state.connection !== ConnectionStatus.ONLINE}
            onClick={() => store.catchUp()}
          >
            {buttonLabel}
          </button>
          {!hasTranscripts && summary.status === SummaryStatus.IDLE && (
            <p className='hint'>Nothing transcribed yet.</p>
          )}
        </>
      )}

      {summary.text && (
        <p
          className='brief'
          aria-live='polite'
          data-streaming={streaming ? 'true' : undefined}
          data-testid='brief'
        >
          {summary.text}
        </p>
      )}
      {summary.status === SummaryStatus.DONE && summary.count === 0 && (
        <p className='hint'>Nothing transcribed to summarise.</p>
      )}
      {summary.status === SummaryStatus.ERROR && (
        <p className='join-error' role='alert' data-testid='summary-error'>
          {summary.error}
        </p>
      )}
    </section>
  )
}

export default CatchUp
