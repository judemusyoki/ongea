import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { makeFloor, makeState, makeTransmission } from '../helpers/makeState'
import Log from '@/components/Log'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'

describe('Log', () => {
  test('says so when nothing has been said', () => {
    render(<Log state={makeState()} />)
    expect(screen.getByTestId('log')).toHaveTextContent('0 transmissions')
    expect(screen.getByTestId('log-empty')).toBeInTheDocument()
  })

  test('lists each transmission with its speaker, length and transcript', () => {
    const log = [
      makeTransmission({ id: 'a', transcript: 'gate two is clear', durationMs: 3_200 }),
      makeTransmission({
        id: 'b',
        speaker: { id: 'alice-id', name: 'Alice' },
        transcript: 'copy that',
      }),
    ]
    render(<Log state={makeState({ log })} />)

    const entries = screen.getAllByTestId('log-entry')
    expect(entries).toHaveLength(2)
    expect(within(entries[0]!).getByText('Bob')).toBeInTheDocument()
    expect(within(entries[0]!).getByText('3 s')).toBeInTheDocument()
    expect(within(entries[0]!).getByText('gate two is clear')).toBeInTheDocument()
    expect(screen.queryByTestId('log-empty')).not.toBeInTheDocument()
  })

  test('marks my own entries', () => {
    const log = [
      makeTransmission({ id: 'a' }),
      makeTransmission({ id: 'b', speaker: { id: 'alice-id', name: 'Alice' } }),
    ]
    render(<Log state={makeState({ log })} />)
    const entries = screen.getAllByTestId('log-entry')
    expect(entries[0]).not.toHaveAttribute('data-mine')
    expect(entries[1]).toHaveAttribute('data-mine', 'true')
  })

  test('says when an entry has no transcript, was cut off, or lost its connection', () => {
    const log = [
      makeTransmission({ id: 'a', transcript: null }),
      makeTransmission({ id: 'b', endReason: ReleaseReason.TIMEOUT }),
      makeTransmission({ id: 'c', endReason: ReleaseReason.DISCONNECTED }),
    ]
    render(<Log state={makeState({ log })} />)
    const entries = screen.getAllByTestId('log-entry')
    expect(entries[0]).toHaveTextContent('Voice only, no transcript')
    expect(entries[1]).toHaveTextContent('cut off at limit')
    expect(entries[2]).toHaveTextContent('lost connection')
  })

  test('shows who is talking now, with my own live caption', () => {
    const { rerender } = render(<Log state={makeState({ floor: makeFloor() })} />)
    expect(screen.getByTestId('log-live-entry')).toHaveTextContent('Bob')
    expect(screen.getByTestId('log-live-entry')).toHaveTextContent('talking now')
    expect(screen.queryByTestId('log-empty')).not.toBeInTheDocument()

    const mine = makeFloor({ mine: true, holder: { id: 'alice-id', name: 'Alice' } })
    rerender(<Log state={makeState({ floor: mine, caption: 'heading to the gate' })} />)
    expect(screen.getByTestId('log-live-entry')).toHaveTextContent('heading to the gate')
    expect(screen.getByTestId('log-live-entry')).toHaveAttribute('data-mine', 'true')
  })

  test('warns when this browser is expected to transcribe but cannot', () => {
    const { rerender } = render(
      <Log state={makeState({ clientTranscribes: true, canDictate: false })} />,
    )
    expect(screen.getByTestId('no-transcripts-hint')).toBeInTheDocument()

    rerender(<Log state={makeState({ clientTranscribes: true, canDictate: true })} />)
    expect(screen.queryByTestId('no-transcripts-hint')).not.toBeInTheDocument()
  })

  test('scrolls the newest entry into view', () => {
    render(<Log state={makeState({ log: [makeTransmission()] })} />)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'end' })
  })
})
