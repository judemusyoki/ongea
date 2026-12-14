import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import JoinScreen from '@/components/JoinScreen'
import { store } from '@/store/store'
import { Theme } from '@/constants/Theme'

beforeEach(() => vi.clearAllMocks())

describe('JoinScreen', () => {
  test('renders the form with the default channel', () => {
    render(<JoinScreen error={null} theme={Theme.DARK} />)
    expect(screen.getByRole('heading', { name: 'Ongea Sasa' })).toBeInTheDocument()
    expect(screen.getByTestId('join-name')).toHaveValue('')
    expect(screen.getByTestId('join-channel')).toHaveValue('ops')
    expect(screen.queryByTestId('join-error')).not.toBeInTheDocument()
  })

  test('prefills the name and channel saved last time', () => {
    localStorage.setItem('ongea:name', 'Alice')
    localStorage.setItem('ongea:channel', 'night-shift')
    render(<JoinScreen error={null} theme={Theme.DARK} />)
    expect(screen.getByTestId('join-name')).toHaveValue('Alice')
    expect(screen.getByTestId('join-channel')).toHaveValue('night-shift')
  })

  test('a channel in the page address wins over the saved one', () => {
    localStorage.setItem('ongea:channel', 'night-shift')
    history.replaceState(null, '', '/#gate-two')
    render(<JoinScreen error={null} theme={Theme.DARK} />)
    expect(screen.getByTestId('join-channel')).toHaveValue('gate-two')
  })

  test('shows the error as an alert', () => {
    render(<JoinScreen error='Enter a name of up to 32 characters.' theme={Theme.DARK} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name of up to 32 characters.')
  })

  test('submitting joins with what was typed and remembers it', async () => {
    const user = userEvent.setup()
    render(<JoinScreen error={null} theme={Theme.DARK} />)

    await user.type(screen.getByTestId('join-name'), ' Alice ')
    await user.clear(screen.getByTestId('join-channel'))
    await user.type(screen.getByTestId('join-channel'), 'Night Shift')
    await user.click(screen.getByTestId('join-submit'))

    expect(store.join).toHaveBeenCalledTimes(1)
    expect(store.join).toHaveBeenCalledWith(' Alice ', 'Night Shift')
    expect(localStorage.getItem('ongea:name')).toBe('Alice')
    expect(localStorage.getItem('ongea:channel')).toBe('night-shift')
  })

  test('offers the theme switch, showing the theme in use', async () => {
    const user = userEvent.setup()
    render(<JoinScreen error={null} theme={Theme.LIGHT} />)
    expect(screen.getByTestId('theme-light')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('theme-dark')).toHaveAttribute('aria-pressed', 'false')

    await user.click(screen.getByTestId('theme-basic'))
    expect(store.setTheme).toHaveBeenCalledWith(Theme.BASIC)
    expect(store.join, 'picking a theme does not submit the form').not.toHaveBeenCalled()
  })

  test('does not join without a name', async () => {
    const user = userEvent.setup()
    render(<JoinScreen error={null} theme={Theme.DARK} />)
    await user.click(screen.getByTestId('join-submit'))
    expect(store.join).not.toHaveBeenCalled()
  })
})
