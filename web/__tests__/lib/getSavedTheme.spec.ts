import { describe, expect, test } from 'vitest'

import { getSavedTheme } from '@/lib/getSavedTheme'
import { Theme } from '@/constants/Theme'

describe('getSavedTheme', () => {
  test('is the dark theme when nothing has been chosen', () => {
    expect(getSavedTheme()).toBe(Theme.DARK)
  })

  test('is the theme chosen on this device', () => {
    localStorage.setItem('ongea:theme', 'retro')
    expect(getSavedTheme()).toBe(Theme.RETRO)
  })

  test('falls back to the dark theme when what is saved is not a theme', () => {
    localStorage.setItem('ongea:theme', 'solarized')
    expect(getSavedTheme()).toBe(Theme.DARK)
  })
})
