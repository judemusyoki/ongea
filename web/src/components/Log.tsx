// React
import { type FC, Fragment, useCallback, useEffect, useRef, useState } from 'react'

// Lib
import { findGapIndex } from '@/lib/findGapIndex'
import { formatSeconds } from '@/lib/formatSeconds'
import { formatTransmissions } from '@/lib/formatTransmissions'
import { isNearBottom } from '@/lib/isNearBottom'

// Store
import { store } from '@/store/store'

// Components
import AwayMarker from '@/components/AwayMarker'
import Brief from '@/components/Brief'
import LanguageMenu from '@/components/LanguageMenu'
import SaveRecord from '@/components/SaveRecord'
import Words from '@/components/Words'

// Types
import type { Missed, State } from '@/types/state'

// Constants
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { SummaryStatus } from '@/constants/SummaryStatus'
import { GAP_MARGIN_PX } from '@/constants/talk'

type LogProps = {
  state: State
}

const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })

/** The conversation: every transmission as a chat entry, with the catch-up button at the point where I stopped listening. */
const Log: FC<LogProps> = ({ state }) => {
  const list = useRef<HTMLOListElement>(null)
  // True while the list is at its end, so new entries keep it there.
  const following = useRef(true)
  const { log, floor, caption, userId, transcribing, language, translations } = state
  const { missed, summary, summariesEnabled } = state

  // Keep the newest entry in view by scrolling the list itself. `scrollIntoView` would also scroll
  // the page, which on a phone drags the talk button out from under the thumb holding it.
  // Only while the list is already at the bottom, so reading further up is not interrupted.
  useEffect(() => {
    const entries = list.current
    if (floor?.mine) following.current = true
    if (entries && following.current) entries.scrollTop = entries.scrollHeight
  }, [log, floor, caption, summary.text])

  // The gap I was away for stays marked after its brief has cleared the unread count.
  const [kept, setKept] = useState<Missed | null>(null)
  // A brief of the whole log sits after the entry that was newest when it was asked for.
  const [briefAfter, setBriefAfter] = useState<string | null>(null)
  const gap = missed ?? kept
  const gapIndex = findGapIndex(log, gap)
  const briefShown = summary.status !== SummaryStatus.IDLE
  const briefAfterIndex = log.findIndex((entry) => entry.id === briefAfter)
  const briefIndex = !briefShown
    ? -1
    : kept
      ? gapIndex
      : briefAfterIndex === -1
        ? log.length
        : briefAfterIndex + 1

  // Arriving to missed transmissions, or asking for their brief: bring the marker to the top of the list.
  const showGap = useCallback(() => {
    const entries = list.current
    const marker = entries?.querySelector<HTMLElement>('.away')
    if (!entries || !marker) return
    entries.scrollTop = marker.offsetTop - GAP_MARGIN_PX
    following.current = isNearBottom(entries)
  }, [])
  const missedSince = missed?.since
  useEffect(() => {
    if (missedSince !== undefined) showGap()
  }, [missedSince, showGap])

  /** Logged while I was away and not yet briefed or dismissed. */
  const unread = (index: number) =>
    Boolean(missed) && index >= gapIndex && index < gapIndex + missed!.count
  const streaming = summary.status === SummaryStatus.STREAMING
  const offline = state.connection !== ConnectionStatus.ONLINE
  const hasTranscripts = (from: number) =>
    log.some((entry, index) => index >= from && entry.transcript)
  const noTranscripts = state.clientTranscribes && !state.canDictate

  const away = gap && (
    <AwayMarker
      gap={gap}
      sinceText={clock.format(gap.since)}
      summariesEnabled={summariesEnabled}
      status={summary.status}
      briefed={Boolean(kept)}
      disabled={streaming || offline || !hasTranscripts(gapIndex)}
      onBrief={() => {
        setKept(gap)
        store.catchUp(gap.since)
        showGap()
      }}
      onDismiss={missed ? () => store.markSeen() : undefined}
    />
  )
  const brief = <Brief summary={summary} />

  return (
    <section className='convo' aria-label='Conversation' data-testid='log'>
      <header className='convo-head'>
        <h2>Conversation</h2>
        <span className='convo-count' data-testid='log-count'>
          {formatTransmissions(log.length)}
        </span>
        {state.translationsEnabled && <LanguageMenu language={language} />}
        {summariesEnabled && !missed && (
          <button
            type='button'
            className='chip summarise'
            data-testid='summarise-button'
            disabled={streaming || offline || !hasTranscripts(0)}
            onClick={() => {
              setKept(null)
              setBriefAfter(log.at(-1)?.id ?? null)
              following.current = true
              store.catchUp()
            }}
          >
            {streaming && !kept ? 'Writing…' : 'Summarise all'}
          </button>
        )}
      </header>

      {noTranscripts && (
        <p className='hint' data-testid='no-transcripts-hint'>
          This browser cannot transcribe speech. Use Chrome, Edge or Safari for transcripts.
        </p>
      )}
      {!summariesEnabled && !gap && (
        <p className='hint' data-testid='summaries-off-hint'>
          AI briefs are off on this server.
        </p>
      )}

      <ol
        className='entries'
        ref={list}
        // A list that scrolls must take the focus, or the arrow keys cannot scroll it in every browser.
        tabIndex={0}
        aria-label='Transmissions'
        data-testid='log-entries'
        onScroll={(event) => {
          following.current = isNearBottom(event.currentTarget)
        }}
      >
        {log.length === 0 && !floor && (
          <li className='empty' data-testid='log-empty'>
            Nothing said yet. Hold the button and say something.
          </li>
        )}
        {log.map((entry, index) => {
          const mine = entry.speaker.id === userId
          return (
            <Fragment key={entry.id}>
              {index === gapIndex && away}
              {index === briefIndex && brief}
              <li
                className='entry'
                data-mine={mine ? 'true' : undefined}
                data-missed={unread(index) ? 'true' : undefined}
                data-testid='log-entry'
              >
                <div className='entry-meta'>
                  <strong>{mine ? 'You' : entry.speaker.name}</strong>
                  {unread(index) && <span className='tag'>missed</span>}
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
                    {transcribing.includes(entry.id)
                      ? 'Transcribing…'
                      : 'Voice only, no transcript'}
                  </p>
                )}
              </li>
            </Fragment>
          )
        })}
        {gapIndex === log.length && away}
        {briefIndex === log.length && brief}
        {floor && (
          <li
            className='entry live'
            data-mine={floor.mine ? 'true' : undefined}
            data-testid='log-live-entry'
          >
            <div className='entry-meta'>
              <strong>{floor.mine ? 'You' : floor.holder.name}</strong>
              <span>{floor.mine ? 'are' : 'is'} talking now…</span>
            </div>
            {floor.mine && caption && <p>{caption}</p>}
          </li>
        )}
      </ol>

      {/* A brief of the stretch I was away for starts there; any other covers everything. */}
      <SaveRecord state={state} briefSince={kept ? kept.since : null} />

      <footer className='statusbar' data-testid='statusbar'>
        <span>{state.members.length} on channel</span>
        <span>{Math.round(state.maxTalkMs / 1000)} s talk limit</span>
      </footer>
    </section>
  )
}

export default Log
