// React
import { type FC, useEffect, useRef } from 'react'

// Lib
import { formatSeconds } from '@/lib/formatSeconds'

// Components
import LanguageMenu from '@/components/LanguageMenu'
import Words from '@/components/Words'

// Types
import type { State } from '@/types/state'

// Constants
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'

type LogProps = {
  state: State
}

const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

const Log: FC<LogProps> = ({ state }) => {
  const list = useRef<HTMLOListElement>(null)
  const { log, floor, caption, userId, transcribing, language, translations } = state

  // Keep the newest entry in view by scrolling the list itself. `scrollIntoView` would also scroll
  // the page, which on a phone drags the talk button out from under the thumb holding it.
  useEffect(() => {
    const entries = list.current
    if (entries) entries.scrollTop = entries.scrollHeight
  }, [log, floor, caption])

  const noTranscripts = state.clientTranscribes && !state.canDictate

  return (
    <section className='panel log' aria-label='Transmission log' data-testid='log'>
      <header className='panel-head'>
        <h2>Log</h2>
        <span className='eyebrow'>{log.length} transmissions</span>
        {state.translationsEnabled && <LanguageMenu language={language} />}
      </header>

      {noTranscripts && (
        <p className='hint' data-testid='no-transcripts-hint'>
          This browser cannot transcribe speech. Use Chrome, Edge or Safari for transcripts.
        </p>
      )}

      <ol className='entries' ref={list} data-testid='log-entries'>
        {log.length === 0 && !floor && (
          <li className='empty' data-testid='log-empty'>
            Nothing said yet. Hold the button and say something.
          </li>
        )}
        {log.map((entry) => (
          <li
            key={entry.id}
            className='entry'
            data-mine={entry.speaker.id === userId ? 'true' : undefined}
            data-testid='log-entry'
          >
            <div className='entry-meta'>
              <strong>{entry.speaker.name}</strong>
              <span>{clock.format(entry.startedAt)}</span>
              <span>{formatSeconds(entry.durationMs)}</span>
              {entry.endReason === ReleaseReason.TIMEOUT && <span>cut off at limit</span>}
              {entry.endReason === ReleaseReason.DISCONNECTED && <span>lost connection</span>}
            </div>
            {entry.transcript ? (
              <Words
                spoken={entry.transcript}
                translated={translations[entry.id]}
                language={language}
              />
            ) : (
              <p className='untranscribed'>
                {transcribing.includes(entry.id) ? 'Transcribing…' : 'Voice only, no transcript'}
              </p>
            )}
          </li>
        ))}
        {floor && (
          <li
            className='entry live'
            data-mine={floor.mine ? 'true' : undefined}
            data-testid='log-live-entry'
          >
            <div className='entry-meta'>
              <strong>{floor.holder.name}</strong>
              <span>talking now</span>
            </div>
            {floor.mine && caption && <p>{caption}</p>}
          </li>
        )}
      </ol>
    </section>
  )
}

export default Log
