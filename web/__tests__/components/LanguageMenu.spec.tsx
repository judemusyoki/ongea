import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import LanguageMenu from '@/components/LanguageMenu'
import { store } from '@/store/store'
import { Language } from '@ongea/shared/constants/Language'
import { LANGUAGE_NAMES } from '@ongea/shared/constants/LanguageNames'

beforeEach(() => vi.clearAllMocks())

describe('LanguageMenu', () => {
  test('is labelled, and offers "As spoken" then every language by name', () => {
    render(<LanguageMenu language={null} />)
    const menu = screen.getByLabelText('Read in')
    expect(menu).toBe(screen.getByTestId('language-menu'))
    expect(
      within(menu)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['As spoken', ...Object.values(LANGUAGE_NAMES)])
  })

  test('shows "As spoken" when no language is chosen, and the chosen one otherwise', () => {
    const { rerender } = render(<LanguageMenu language={null} />)
    expect(screen.getByTestId('language-menu')).toHaveDisplayValue('As spoken')

    rerender(<LanguageMenu language={Language.SWAHILI} />)
    expect(screen.getByTestId('language-menu')).toHaveDisplayValue('Swahili')
  })

  test('choosing a language tells the store its code', async () => {
    const user = userEvent.setup()
    render(<LanguageMenu language={null} />)
    await user.selectOptions(screen.getByTestId('language-menu'), 'Danish')
    expect(store.setLanguage).toHaveBeenCalledTimes(1)
    expect(store.setLanguage).toHaveBeenCalledWith(Language.DANISH)
  })

  test('choosing "As spoken" clears the language', async () => {
    const user = userEvent.setup()
    render(<LanguageMenu language={Language.DANISH} />)
    await user.selectOptions(screen.getByTestId('language-menu'), 'As spoken')
    expect(store.setLanguage).toHaveBeenCalledWith(null)
  })
})
