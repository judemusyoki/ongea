import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { makeState, makeTransmission } from '../helpers/makeState'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import CatchUp from '@/components/CatchUp'
import { store } from '@/store/store'
import { ConnectionStatus } from '@/constants/ConnectionStatus'
import { SummaryStatus } from '@/constants/SummaryStatus'

const enabled = (patch = {}) =>
  makeState({ summariesEnabled: true, log: [makeTransmission()], ...patch })

beforeEach(() => vi.clearAllMocks())

describe('CatchUp', () => {
  test('explains when summaries are off on the server', () => {
    render(<CatchUp state={makeState({ summariesEnabled: false })} />)
    expect(screen.getByTestId('summaries-off-hint')).toBeInTheDocument()
    expect(screen.queryByTestId('catch-up-button')).not.toBeInTheDocument()
  })

  test('offers a summary of the log and asks for it on click', async () => {
    const user = userEvent.setup()
    render(<CatchUp state={enabled()} />)
    const button = screen.getByTestId('catch-up-button')
    expect(button).toHaveTextContent('Summarise the log')
    expect(button).toBeEnabled()

    await user.click(button)
    expect(store.catchUp).toHaveBeenCalledTimes(1)
  })

  test('shows the missed count, and Dismiss clears it', async () => {
    const user = userEvent.setup()
    render(<CatchUp state={enabled({ missed: { since: 0, count: 3 } })} />)
    expect(screen.getByTestId('missed-badge')).toHaveTextContent('3 missed')
    expect(screen.getByTestId('catch-up-button')).toHaveTextContent('Brief me on what I missed')

    await user.click(screen.getByTestId('dismiss-missed'))
    expect(store.markSeen).toHaveBeenCalledTimes(1)
  })

  test('is disabled with nothing transcribed, and says so', () => {
    render(<CatchUp state={enabled({ log: [makeTransmission({ transcript: null })] })} />)
    expect(screen.getByTestId('catch-up-button')).toBeDisabled()
    expect(screen.getByText('Nothing transcribed yet.')).toBeInTheDocument()
  })

  test('is disabled while offline', () => {
    render(<CatchUp state={enabled({ connection: ConnectionStatus.RECONNECTING })} />)
    expect(screen.getByTestId('catch-up-button')).toBeDisabled()
  })

  test('shows the brief as it streams and locks the button', () => {
    const summary = { status: SummaryStatus.STREAMING, text: 'Gate two', count: 0, error: null }
    render(<CatchUp state={enabled({ summary })} />)
    expect(screen.getByTestId('catch-up-button')).toBeDisabled()
    expect(screen.getByTestId('catch-up-button')).toHaveTextContent('Writing your brief…')
    expect(screen.getByTestId('brief')).toHaveTextContent('Gate two')
    expect(screen.getByTestId('brief')).toHaveAttribute('data-streaming', 'true')
  })

  test('keeps the finished brief and unlocks the button', () => {
    const summary = {
      status: SummaryStatus.DONE,
      text: 'Gate two is clear.',
      count: 2,
      error: null,
    }
    render(<CatchUp state={enabled({ summary })} />)
    expect(screen.getByTestId('brief')).toHaveTextContent('Gate two is clear.')
    expect(screen.getByTestId('brief')).not.toHaveAttribute('data-streaming')
    expect(screen.getByTestId('catch-up-button')).toBeEnabled()
  })

  test('says when there was nothing to summarise', () => {
    const summary = { status: SummaryStatus.DONE, text: '', count: 0, error: null }
    render(<CatchUp state={enabled({ summary })} />)
    expect(screen.getByText('Nothing transcribed to summarise.')).toBeInTheDocument()
    expect(screen.queryByTestId('brief')).not.toBeInTheDocument()
  })

  test('shows a failure as an alert', () => {
    const summary = {
      status: SummaryStatus.ERROR,
      text: '',
      count: 0,
      error: 'Could not generate a summary.',
    }
    render(<CatchUp state={enabled({ summary })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not generate a summary.')
  })
})
