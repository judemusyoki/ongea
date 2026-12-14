import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'

import InviteButton from '@/components/InviteButton'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('InviteButton', () => {
  test('renders the invite label', () => {
    render(<InviteButton />)
    expect(screen.getByTestId('invite-button')).toHaveTextContent('Copy invite link')
  })

  test('copies the page address, confirms, then goes back to the label', async () => {
    // Fake time that still moves, so the clipboard's own timers run.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    // user-event gives the page a working clipboard to copy into.
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    history.replaceState(null, '', '/#ops')
    render(<InviteButton />)

    await user.click(screen.getByTestId('invite-button'))

    expect(await navigator.clipboard.readText()).toBe(location.href)
    expect(location.href).toMatch(/#ops$/)
    expect(screen.getByTestId('invite-button')).toHaveTextContent('Link copied')
    expect(screen.getByTestId('invite-status')).toHaveAttribute('role', 'status')
    expect(screen.getByTestId('invite-status')).toHaveTextContent('Link copied')

    act(() => vi.advanceTimersByTime(1_500))
    expect(screen.getByTestId('invite-button')).toHaveTextContent('Copy invite link')
    expect(screen.getByTestId('invite-status')).toBeEmptyDOMElement()
  })

  test('keeps the label when the clipboard is blocked', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    writeText.mockRejectedValue(new Error('blocked'))
    render(<InviteButton />)

    await user.click(screen.getByTestId('invite-button'))

    expect(writeText).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('invite-button')).toHaveTextContent('Copy invite link')
  })

  test('tells a screen reader when the clipboard is blocked, and where the link is', async () => {
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('blocked'))
    render(<InviteButton />)
    expect(screen.getByTestId('invite-status')).toBeEmptyDOMElement()

    await user.click(screen.getByTestId('invite-button'))

    expect(screen.getByTestId('invite-status')).toHaveTextContent(
      'Could not copy. The link is in the address bar.',
    )
  })
})
