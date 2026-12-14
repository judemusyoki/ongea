import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { makeState, makeTransmission } from '../helpers/makeState'
import Printout from '@/components/Printout'
import { buildRecord } from '@/lib/buildRecord'
import { Language } from '@ongea/shared/constants/Language'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'
import { SummaryStatus } from '@/constants/SummaryStatus'

const log = [
  makeTransmission({ id: 'a', transcript: 'gate two is clear', durationMs: 3_200 }),
  makeTransmission({
    id: 'b',
    speaker: { id: 'alice-id', name: 'Alice' },
    transcript: null,
    endReason: ReleaseReason.DISCONNECTED,
  }),
]

const done = { status: SummaryStatus.DONE, text: 'Gate two is clear.', count: 2, error: null }

describe('Printout', () => {
  test('heads the document with the channel, the counts and who spoke', () => {
    render(<Printout record={buildRecord(makeState({ log }), null)} />)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Channel ops')
    expect(screen.getByTestId('printout-span')).toHaveTextContent('2 transmissions · 2 speakers')
    expect(screen.getByText('Speakers: Bob, Alice')).toBeInTheDocument()
  })

  test('lists every transmission, with a note where there are no words', () => {
    render(<Printout record={buildRecord(makeState({ log }), null)} />)

    const lines = screen.getAllByTestId('printout-line')
    expect(lines).toHaveLength(2)
    expect(within(lines[0]!).getByText('Bob')).toBeInTheDocument()
    expect(within(lines[0]!).getByText('3 s')).toBeInTheDocument()
    expect(within(lines[0]!).getByText('gate two is clear')).toBeInTheDocument()
    // My own words go under my name: the document is for other people.
    expect(within(lines[1]!).getByText('Alice')).toBeInTheDocument()
    expect(within(lines[1]!).getByText('lost connection')).toBeInTheDocument()
    expect(within(lines[1]!).getByText('Voice only, no transcript')).toBeInTheDocument()
  })

  test('has no summary until a brief has been written', () => {
    render(<Printout record={buildRecord(makeState({ log }), null)} />)
    expect(screen.queryByTestId('printout-summary')).not.toBeInTheDocument()
  })

  test('puts the brief above the transcript, saying what it covers', () => {
    render(<Printout record={buildRecord(makeState({ log, summary: done }), null)} />)

    const summary = screen.getByTestId('printout-summary')
    expect(summary).toHaveTextContent('Summary of the whole conversation')
    expect(summary).toHaveTextContent('Gate two is clear.')
    expect(
      summary.compareDocumentPosition(screen.getAllByTestId('printout-line')[0]!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  test('names the reading language and marks the lines translated into it', () => {
    const state = makeState({
      log,
      language: Language.SWAHILI,
      translations: { a: 'lango la pili liko wazi' },
    })
    render(<Printout record={buildRecord(state, null)} />)

    expect(screen.getByText('Read in Swahili; translated lines are marked.')).toBeInTheDocument()
    const line = screen.getAllByTestId('printout-line')[0]!
    expect(within(line).getByText('translated')).toBeInTheDocument()
    expect(within(line).getByText('lango la pili liko wazi')).toHaveAttribute('lang', 'sw')
  })
})
