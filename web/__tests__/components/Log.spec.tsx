import { fireEvent, render, screen, within } from '@testing-library/react'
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
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { SummaryStatus } from '@/constants/SummaryStatus'

afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

/** jsdom has no layout, so give every element a height to scroll through. */
const stubScrollHeight = (height: number) =>
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(height)

const ALICE = { id: 'alice-id', name: 'Alice' }

/** Three transmissions, a second apart. */
const threeEntries = () => [
  makeTransmission({ id: 'a', startedAt: 1_000, transcript: 'gate two is clear' }),
  makeTransmission({ id: 'b', startedAt: 2_000, transcript: 'lorry at the barrier' }),
  makeTransmission({ id: 'c', startedAt: 3_000, transcript: 'letting it through' }),
]

/** The entries, markers and briefs in the order the list shows them. */
const listOrder = () =>
  [...screen.getByTestId('log-entries').children].map((item) => item.getAttribute('data-testid'))

const streaming = { status: SummaryStatus.STREAMING, text: '', count: 0, error: null }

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
    expect(screen.getByTestId('log-count')).toHaveTextContent('2 transmissions')
  })

  test('counts a single transmission in the singular', () => {
    render(<Log state={makeState({ log: [makeTransmission()] })} />)
    expect(screen.getByTestId('log-count')).toHaveTextContent('1 transmission')
    expect(screen.getByTestId('log-count')).not.toHaveTextContent('transmissions')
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
    expect(within(entries[1]!).getByText('You')).toBeInTheDocument()
    expect(within(entries[1]!).queryByText('Alice')).not.toBeInTheDocument()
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
    expect(screen.getByTestId('log-live-entry')).toHaveTextContent('Bobis talking now…')
    expect(screen.queryByTestId('log-empty')).not.toBeInTheDocument()

    const mine = makeFloor({ mine: true, holder: { id: 'alice-id', name: 'Alice' } })
    rerender(<Log state={makeState({ floor: mine, caption: 'heading to the gate' })} />)
    expect(screen.getByTestId('log-live-entry')).toHaveTextContent('Youare talking now…')
    expect(screen.getByTestId('log-live-entry')).toHaveTextContent('heading to the gate')
    expect(screen.getByTestId('log-live-entry')).toHaveAttribute('data-mine', 'true')
  })

  test('ends with who is on the channel and the talk limit', () => {
    render(<Log state={makeState({ maxTalkMs: 20_000 })} />)
    expect(screen.getByTestId('statusbar')).toHaveTextContent('2 on channel')
    expect(screen.getByTestId('statusbar')).toHaveTextContent('20 s talk limit')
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

  describe('what I missed', () => {
    const away = (patch = {}) =>
      makeState({
        summariesEnabled: true,
        log: threeEntries(),
        missed: { since: 1_500, count: 2 },
        ...patch,
      })

    test('puts a marker where I stopped listening and tags what came after', () => {
      render(<Log state={away()} />)
      expect(listOrder()).toEqual(['log-entry', 'away-marker', 'log-entry', 'log-entry'])
      expect(screen.getByTestId('away-marker')).toHaveTextContent('You were away')
      expect(screen.getByTestId('away-count')).toHaveTextContent('2 transmissions since')

      const entries = screen.getAllByTestId('log-entry')
      expect(entries[0]).not.toHaveAttribute('data-missed')
      expect(entries[0]).not.toHaveTextContent('missed')
      expect(entries[1]).toHaveAttribute('data-missed', 'true')
      expect(entries[1]).toHaveTextContent('missed')
      expect(entries[2]).toHaveAttribute('data-missed', 'true')
    })

    test('the marker opens the log for someone who was never on the channel', () => {
      render(<Log state={away({ missed: { since: 0, count: 3 } })} />)
      expect(listOrder()).toEqual(['away-marker', 'log-entry', 'log-entry', 'log-entry'])
      expect(screen.getByTestId('away-marker')).toHaveTextContent('Before you joined')
      expect(screen.getByTestId('away-count')).toHaveTextContent(
        '3 transmissions already on this channel',
      )
    })

    test('has no marker when nothing was missed', () => {
      render(<Log state={away({ missed: null })} />)
      expect(screen.queryByTestId('away-marker')).not.toBeInTheDocument()
      expect(screen.queryByTestId('brief')).not.toBeInTheDocument()
    })

    test('the whole-log button steps aside while there is something to catch up on', () => {
      render(<Log state={away()} />)
      expect(screen.queryByTestId('summarise-button')).not.toBeInTheDocument()
    })

    test('Catch me up asks for a brief of what came after I left', async () => {
      const user = userEvent.setup()
      render(<Log state={away()} />)
      await user.click(screen.getByTestId('catch-up-button'))
      expect(store.catchUp).toHaveBeenCalledTimes(1)
      expect(store.catchUp).toHaveBeenCalledWith(1_500)
    })

    test('the brief is written at the marker, which stays once the entries are read', async () => {
      const user = userEvent.setup()
      const { rerender } = render(<Log state={away()} />)
      await user.click(screen.getByTestId('catch-up-button'))

      rerender(<Log state={away({ summary: { ...streaming, text: 'A lorry' } })} />)
      expect(listOrder()).toEqual(['log-entry', 'away-marker', 'brief', 'log-entry', 'log-entry'])
      expect(screen.getByTestId('catch-up-button')).toHaveTextContent('Writing your brief…')
      expect(screen.getByTestId('catch-up-button')).toBeDisabled()
      expect(screen.queryByTestId('dismiss-missed')).not.toBeInTheDocument()

      // The store clears the missed count when the brief is done.
      const done = {
        status: SummaryStatus.DONE,
        text: 'A lorry came through.',
        count: 2,
        error: null,
      }
      rerender(<Log state={away({ missed: null, summary: done })} />)
      expect(listOrder()).toEqual(['log-entry', 'away-marker', 'brief', 'log-entry', 'log-entry'])
      expect(screen.getByTestId('brief-text')).toHaveTextContent('A lorry came through.')
      expect(screen.getByTestId('catch-up-button')).toHaveTextContent('Brief me again')
      expect(screen.queryByTestId('dismiss-missed')).not.toBeInTheDocument()
      for (const entry of screen.getAllByTestId('log-entry')) {
        expect(entry).not.toHaveAttribute('data-missed')
      }
    })

    test('Brief me again asks for the same stretch', async () => {
      const user = userEvent.setup()
      const { rerender } = render(<Log state={away()} />)
      await user.click(screen.getByTestId('catch-up-button'))
      const done = {
        status: SummaryStatus.DONE,
        text: 'A lorry came through.',
        count: 2,
        error: null,
      }
      rerender(<Log state={away({ missed: null, summary: done })} />)

      await user.click(screen.getByTestId('catch-up-button'))
      expect(store.catchUp).toHaveBeenCalledTimes(2)
      expect(store.catchUp).toHaveBeenLastCalledWith(1_500)
    })

    test('Dismiss marks everything seen, and the marker goes with the count', async () => {
      const user = userEvent.setup()
      const { rerender } = render(<Log state={away()} />)
      await user.click(screen.getByTestId('dismiss-missed'))
      expect(store.markSeen).toHaveBeenCalledTimes(1)
      expect(store.catchUp).not.toHaveBeenCalled()

      rerender(<Log state={away({ missed: null })} />)
      expect(screen.queryByTestId('away-marker')).not.toBeInTheDocument()
      expect(screen.getByTestId('summarise-button')).toBeInTheDocument()
    })

    test('cannot brief while offline, or when nothing I missed was transcribed', () => {
      const { rerender } = render(
        <Log state={away({ connection: ConnectionStatus.RECONNECTING })} />,
      )
      expect(screen.getByTestId('catch-up-button')).toBeDisabled()

      const log = threeEntries().map((entry, index) =>
        index === 0 ? entry : { ...entry, transcript: null },
      )
      rerender(<Log state={away({ log })} />)
      expect(
        screen.getByTestId('catch-up-button'),
        'the one transcript is from before I left',
      ).toBeDisabled()
    })

    test('sits at the end when I missed only what is being said now', () => {
      render(<Log state={away({ missed: { since: 3_000, count: 0 }, floor: makeFloor() })} />)
      expect(listOrder()).toEqual([
        'log-entry',
        'log-entry',
        'log-entry',
        'away-marker',
        'log-live-entry',
      ])
    })

    test('says briefs are off on the marker, and still lets me dismiss it', () => {
      render(<Log state={away({ summariesEnabled: false })} />)
      expect(
        within(screen.getByTestId('away-marker')).getByTestId('summaries-off-hint'),
      ).toBeInTheDocument()
      expect(screen.getAllByTestId('summaries-off-hint'), 'said once, not twice').toHaveLength(1)
      expect(screen.queryByTestId('catch-up-button')).not.toBeInTheDocument()
      expect(screen.getByTestId('dismiss-missed')).toBeInTheDocument()
    })
  })

  describe('a brief of the whole log', () => {
    const caughtUp = (patch = {}) =>
      makeState({ summariesEnabled: true, log: threeEntries().slice(0, 2), ...patch })

    test('Summarise all asks for everything', async () => {
      const user = userEvent.setup()
      render(<Log state={caughtUp()} />)
      expect(screen.getByTestId('summarise-button')).toHaveTextContent('Summarise all')

      await user.click(screen.getByTestId('summarise-button'))
      expect(store.catchUp).toHaveBeenCalledTimes(1)
      expect(store.catchUp).toHaveBeenCalledWith()
    })

    test('the brief stays after the entry that was newest when it was asked for', async () => {
      const user = userEvent.setup()
      const { rerender } = render(<Log state={caughtUp()} />)
      await user.click(screen.getByTestId('summarise-button'))

      rerender(<Log state={caughtUp({ summary: streaming })} />)
      expect(listOrder()).toEqual(['log-entry', 'log-entry', 'brief'])
      expect(screen.getByTestId('summarise-button')).toHaveTextContent('Writing…')
      expect(screen.getByTestId('summarise-button')).toBeDisabled()
      expect(screen.getByTestId('brief-wait')).toBeInTheDocument()

      const done = { status: SummaryStatus.DONE, text: 'Gate two is clear.', count: 2, error: null }
      rerender(<Log state={caughtUp({ summary: done, log: threeEntries() })} />)
      expect(listOrder()).toEqual(['log-entry', 'log-entry', 'brief', 'log-entry'])
      expect(screen.getByTestId('summarise-button')).toHaveTextContent('Summarise all')
      expect(screen.getByTestId('summarise-button')).toBeEnabled()
    })

    test('is disabled while offline or with nothing transcribed', () => {
      const { rerender } = render(
        <Log state={caughtUp({ connection: ConnectionStatus.RECONNECTING })} />,
      )
      expect(screen.getByTestId('summarise-button')).toBeDisabled()

      rerender(<Log state={caughtUp({ log: [makeTransmission({ transcript: null })] })} />)
      expect(screen.getByTestId('summarise-button')).toBeDisabled()

      rerender(<Log state={caughtUp({ log: [] })} />)
      expect(screen.getByTestId('summarise-button')).toBeDisabled()
    })

    test('says briefs are off instead of offering one', () => {
      render(<Log state={caughtUp({ summariesEnabled: false })} />)
      expect(screen.getByTestId('summaries-off-hint')).toHaveTextContent(
        'AI briefs are off on this server.',
      )
      expect(screen.queryByTestId('summarise-button')).not.toBeInTheDocument()
    })

    test('a failure shows where the brief would have been', () => {
      const summary = {
        status: SummaryStatus.ERROR,
        text: '',
        count: 0,
        error: 'Could not generate a summary.',
      }
      render(<Log state={caughtUp({ summary })} />)
      expect(listOrder()).toEqual(['log-entry', 'log-entry', 'brief'])
      expect(screen.getByRole('alert')).toHaveTextContent('Could not generate a summary.')
    })
  })

  describe('scrolling', () => {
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

    test('stays put while I am reading further up', () => {
      const scrollHeight = stubScrollHeight(1_000)
      const { rerender } = render(<Log state={makeState({ log: threeEntries() })} />)
      const entries = screen.getByTestId('log-entries')

      entries.scrollTop = 200
      // user-event has no way to scroll an element.
      fireEvent.scroll(entries)

      scrollHeight.mockReturnValue(1_200)
      rerender(<Log state={makeState({ log: threeEntries(), floor: makeFloor() })} />)
      expect(entries.scrollTop).toBe(200)
    })

    test('picks up again once I scroll back to the end', () => {
      const scrollHeight = stubScrollHeight(1_000)
      const { rerender } = render(<Log state={makeState({ log: threeEntries() })} />)
      const entries = screen.getByTestId('log-entries')

      entries.scrollTop = 200
      // user-event has no way to scroll an element.
      fireEvent.scroll(entries)
      entries.scrollTop = 990
      fireEvent.scroll(entries)

      scrollHeight.mockReturnValue(1_200)
      rerender(<Log state={makeState({ log: threeEntries(), floor: makeFloor() })} />)
      expect(entries.scrollTop).toBe(1_200)
    })

    test('my own transmission brings the list back to the end', () => {
      const scrollHeight = stubScrollHeight(1_000)
      const { rerender } = render(<Log state={makeState({ log: threeEntries() })} />)
      const entries = screen.getByTestId('log-entries')

      entries.scrollTop = 200
      // user-event has no way to scroll an element.
      fireEvent.scroll(entries)

      scrollHeight.mockReturnValue(1_200)
      const mine = makeFloor({ mine: true, holder: ALICE })
      rerender(<Log state={makeState({ log: threeEntries(), floor: mine })} />)
      expect(entries.scrollTop).toBe(1_200)
    })

    test('arriving to missed transmissions puts the marker at the top of the list', () => {
      stubScrollHeight(1_000)
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(300)
      render(<Log state={makeState({ log: threeEntries(), missed: { since: 1_500, count: 2 } })} />)
      expect(screen.getByTestId('log-entries').scrollTop).toBe(292)
    })

    test('never scrolls the page itself', () => {
      render(<Log state={makeState({ log: [makeTransmission()], floor: makeFloor() })} />)
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    })
  })
})

describe('Log: saving the conversation', () => {
  test('offers to save it once something has been said', () => {
    const { rerender } = render(<Log state={makeState()} />)
    expect(screen.getByTestId('save-pdf')).toBeDisabled()

    rerender(<Log state={makeState({ log: threeEntries() })} />)
    expect(screen.getByTestId('save-pdf')).toBeEnabled()
    expect(screen.getByTestId('save-text')).toBeEnabled()
  })
})
