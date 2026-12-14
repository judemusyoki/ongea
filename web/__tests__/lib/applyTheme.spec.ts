import { describe, expect, test } from 'vitest'

import { applyTheme } from '@/lib/applyTheme'
import { Theme } from '@/constants/Theme'

describe('applyTheme', () => {
  test('puts the theme on the root element, where the stylesheet reads it', () => {
    applyTheme(Theme.LIGHT)
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })

  test('replaces the theme that was there', () => {
    applyTheme(Theme.LIGHT)
    applyTheme(Theme.BASIC)
    expect(document.documentElement).toHaveAttribute('data-theme', 'basic')
  })
})
