import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, test, vi } from 'vitest'

import AwayMarker from '@/components/AwayMarker'
import { SummaryStatus } from '@/constants/SummaryStatus'

const setup = (patch: Partial<ComponentProps<typeof AwayMarker>> = {}) => {
  const onBrief = vi.fn()
  const onDismiss = vi.fn()
  render(
    <ol>
      <AwayMarker
        gap={{ since: 1_000, count: 3 }}
        sinceText='09:05'
        summariesEnabled
        status={SummaryStatus.IDLE}
        briefed={false}
        disabled={false}
        onBrief={onBrief}
        onDismiss={onDismiss}
        {...patch}
      />
    </ol>,
  )
  return { onBrief, onDismiss }
}

describe('AwayMarker', () => {
  test('says how much was said since I was last here', () => {
    setup()
    expect(screen.getByTestId('away-marker')).toHaveTextContent('You were away')
    expect(screen.getByTestId('away-count')).toHaveTextContent('3 transmissions since 09:05')
  })

  test('counts one transmission in the singular', () => {
    setup({ gap: { since: 1_000, count: 1 } })
    expect(screen.getByTestId('away-count')).toHaveTextContent('1 transmission since 09:05')
  })

  test('is worded for someone who has never been on the channel', () => {
    setup({ gap: { since: 0, count: 2 } })
    expect(screen.getByTestId('away-marker')).toHaveTextContent('Before you joined')
    expect(screen.getByTestId('away-count')).toHaveTextContent(
      '2 transmissions already on this channel',
    )
  })

  test('Catch me up asks for the brief', async () => {
    const user = userEvent.setup()
    const { onBrief, onDismiss } = setup()
    const button = screen.getByTestId('catch-up-button')
    expect(button).toHaveTextContent('Catch me up')

    await user.click(button)
    expect(onBrief).toHaveBeenCalledTimes(1)
    expect(onDismiss).not.toHaveBeenCalled()
  })

  test('Dismiss clears the marker without a brief', async () => {
    const user = userEvent.setup()
    const { onBrief, onDismiss } = setup()
    await user.click(screen.getByTestId('dismiss-missed'))
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(onBrief).not.toHaveBeenCalled()
  })

  test('has no Dismiss once there is nothing left to dismiss', () => {
    setup({ onDismiss: undefined })
    expect(screen.queryByTestId('dismiss-missed')).not.toBeInTheDocument()
  })

  test('says the brief is being written, and hides Dismiss meanwhile', () => {
    setup({ status: SummaryStatus.STREAMING, briefed: true, disabled: true })
    expect(screen.getByTestId('catch-up-button')).toHaveTextContent('Writing your brief…')
    expect(screen.getByTestId('catch-up-button')).toBeDisabled()
    expect(screen.queryByTestId('dismiss-missed')).not.toBeInTheDocument()
  })

  test('offers the brief again once it has been written', () => {
    setup({ status: SummaryStatus.DONE, briefed: true, onDismiss: undefined })
    expect(screen.getByTestId('catch-up-button')).toHaveTextContent('Brief me again')
    expect(screen.getByTestId('catch-up-button')).toBeEnabled()
  })

  test('keeps its own wording while a brief of the whole log is being written', () => {
    setup({ status: SummaryStatus.STREAMING, briefed: false, disabled: true })
    expect(screen.getByTestId('catch-up-button')).toHaveTextContent('Catch me up')
  })

  test('a disabled button does not ask for anything', async () => {
    const user = userEvent.setup()
    const { onBrief } = setup({ disabled: true })
    await user.click(screen.getByTestId('catch-up-button'))
    expect(onBrief).not.toHaveBeenCalled()
  })

  test('explains instead of offering a brief when the server has none', () => {
    setup({ summariesEnabled: false })
    expect(screen.getByTestId('summaries-off-hint')).toHaveTextContent(
      'AI briefs are off on this server.',
    )
    expect(screen.queryByTestId('catch-up-button')).not.toBeInTheDocument()
    expect(screen.getByTestId('dismiss-missed')).toBeInTheDocument()
  })
})
