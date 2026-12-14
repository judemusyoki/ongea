// React
import type { FC } from 'react'

// Lib
import { describeRecord } from '@/lib/describeRecord'
import { formatClock } from '@/lib/formatClock'
import { formatSeconds } from '@/lib/formatSeconds'
import { getSummaryTitle } from '@/lib/getSummaryTitle'

// Types
import type { ChannelRecord } from '@/types/record'

// Constants
import { LANGUAGE_NAMES } from '@ongea/shared/constants/LanguageNames'
import { END_NOTES, NO_TRANSCRIPT } from '@/constants/record'

type PrintoutProps = {
  record: ChannelRecord
}

/** The conversation laid out for paper. Never shown on screen: it is what the browser prints, or saves as a PDF. */
const Printout: FC<PrintoutProps> = ({ record }) => {
  const { summary, language } = record

  return (
    <article className='printout' data-testid='printout'>
      <header>
        <p className='printout-brand'>Ongea Sasa</p>
        <h1>Channel {record.channel}</h1>
        <p data-testid='printout-span'>{describeRecord(record)}</p>
        {record.speakers.length > 0 && <p>Speakers: {record.speakers.join(', ')}</p>}
        {language && <p>Read in {LANGUAGE_NAMES[language]}; translated lines are marked.</p>}
      </header>

      {summary && (
        <section data-testid='printout-summary'>
          <h2>{getSummaryTitle(summary)}</h2>
          <p className='printout-brief' dir='auto'>
            {summary.text}
          </p>
        </section>
      )}

      <section>
        <h2>Transcript</h2>
        <ol>
          {record.lines.map((line) => (
            <li key={line.id} data-testid='printout-line'>
              <div className='printout-meta'>
                <span>{formatClock(line.startedAt)}</span>
                <strong>{line.speaker}</strong>
                <span>{formatSeconds(line.durationMs)}</span>
                {END_NOTES[line.endReason] && <span>{END_NOTES[line.endReason]}</span>}
                {line.translated && <span>translated</span>}
              </div>
              {line.words ? (
                <p dir='auto' lang={line.translated && language ? language : undefined}>
                  {line.words}
                </p>
              ) : (
                <p className='printout-silent'>{NO_TRANSCRIPT}</p>
              )}
            </li>
          ))}
        </ol>
      </section>
    </article>
  )
}

export default Printout
