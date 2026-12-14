import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import ThemeSwitch from '@/components/ThemeSwitch'
import { store } from '@/store/store'
import { Theme } from '@/constants/Theme'

beforeEach(() => vi.clearAllMocks())

describe('ThemeSwitch', () => {
  test('offers the four themes as one labelled group', () => {
    render(<ThemeSwitch theme={Theme.DARK} />)
    const group = screen.getByRole('group', { name: 'Theme' })
    const labels = within(group)
      .getAllByRole('button')
      .map((button) => button.textContent)
    expect(labels).toEqual(['Dark', 'Light', '90s', 'Basic'])
  })

  test.each([
    [Theme.DARK, 'Dark'],
    [Theme.LIGHT, 'Light'],
    [Theme.RETRO, '90s'],
    [Theme.BASIC, 'Basic'],
  ])('with the %s theme in use, only %s is pressed in', (theme, label) => {
    render(<ThemeSwitch theme={theme} />)
    const pressed = screen.getAllByRole('button', { pressed: true })
    expect(pressed).toHaveLength(1)
    expect(pressed[0]).toHaveTextContent(label)
  })

  test('picking a theme tells the store which', async () => {
    const user = userEvent.setup()
    render(<ThemeSwitch theme={Theme.DARK} />)

    await user.click(screen.getByTestId('theme-retro'))
    expect(store.setTheme).toHaveBeenCalledTimes(1)
    expect(store.setTheme).toHaveBeenCalledWith(Theme.RETRO)

    await user.click(screen.getByRole('button', { name: 'Basic' }))
    expect(store.setTheme).toHaveBeenLastCalledWith(Theme.BASIC)
  })
})
