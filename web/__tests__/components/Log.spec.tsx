import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { makeFloor, makeState, makeTransmission } from '../helpers/makeState'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import Log from '@/components/Log'
import { store } from '@/store/store'
import { Language } from '@ongea/shared/constants/Language'
import { ReleaseReason } from '@ongea/shared/constants/ReleaseReason'

afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

/** jsdom has no layout, so give every element a height to scroll through. */
const stubScrollHeight = (height: number) =>
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(height)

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

  test('says an entry is being transcribed while its transcript is expected', () => {
    const log = [
      makeTransmission({ id: 'a', transcript: null }),
      makeTransmission({ id: 'b', transcript: null }),
      makeTransmission({ id: 'c' }),
    ]
    render(<Log state={makeState({ log, transcribing: ['a', 'c'] })} />)
    const entries = screen.getAllByTestId('log-entry')
    expect(entries[0]).toHaveTextContent('Transcribing…')
    expect(entries[1]).toHaveTextContent('Voice only, no transcript')
    expect(entries[2], 'a transcript that has arrived wins').toHaveTextContent('gate two is clear')
    expect(entries[2]).not.toHaveTextContent('Transcribing…')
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

  test('offers a reading language only when the server translates', () => {
    const { rerender } = render(<Log state={makeState()} />)
    expect(screen.queryByTestId('language-menu')).not.toBeInTheDocument()

    rerender(<Log state={makeState({ translationsEnabled: true })} />)
    expect(screen.getByTestId('language-menu')).toHaveValue('')

    rerender(<Log state={makeState({ translationsEnabled: true, language: Language.DANISH })} />)
    expect(screen.getByTestId('language-menu')).toHaveValue('da')
  })

  test('choosing a reading language tells the store', async () => {
    const user = userEvent.setup()
    render(<Log state={makeState({ translationsEnabled: true })} />)
    await user.selectOptions(screen.getByTestId('language-menu'), 'Swahili')
    expect(store.setLanguage).toHaveBeenCalledWith(Language.SWAHILI)
  })

  test('shows an entry in my language once its translation has arrived', () => {
    const log = [
      makeTransmission({ id: 'a', transcript: 'gate two is clear' }),
      makeTransmission({ id: 'b', transcript: 'copy that' }),
    ]
    const state = makeState({
      log,
      translationsEnabled: true,
      language: Language.DANISH,
      translations: { a: 'Port to er fri.' },
    })
    render(<Log state={state} />)

    const entries = screen.getAllByTestId('log-entry')
    expect(within(entries[0]!).getByTestId('words')).toHaveTextContent('Port to er fri.')
    expect(within(entries[0]!).getByTestId('words-toggle')).toBeInTheDocument()
    expect(
      within(entries[1]!).getByTestId('words'),
      'still as spoken until its translation arrives',
    ).toHaveTextContent('copy that')
    expect(within(entries[1]!).queryByTestId('words-toggle')).not.toBeInTheDocument()
  })

  test('scrolls the list to its newest entry', () => {
    stubScrollHeight(480)
    render(<Log state={makeState({ log: [makeTransmission()] })} />)
    expect(screen.getByTestId('log-entries').scrollTop).toBe(480)
  })

  test('follows the list down as entries arrive', () => {
    const scrollHeight = stubScrollHeight(480)
    const { rerender } = render(<Log state={makeState({ log: [makeTransmission()] })} />)

    scrollHeight.mockReturnValue(560)
    rerender(<Log state={makeState({ log: [makeTransmission()], floor: makeFloor() })} />)
    expect(screen.getByTestId('log-entries').scrollTop).toBe(560)
  })

  test('never scrolls the page itself', () => {
    render(<Log state={makeState({ log: [makeTransmission()], floor: makeFloor() })} />)
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })
})
