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

    act(() => vi.advanceTimersByTime(1_500))
    expect(screen.getByTestId('invite-button')).toHaveTextContent('Copy invite link')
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
})
