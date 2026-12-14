import { describe, expect, test } from 'vitest'

import { isTheme } from '@/lib/isTheme'
import { Theme } from '@/constants/Theme'

describe('isTheme', () => {
  test.each(Object.values(Theme))('accepts %s', (theme) => {
    expect(isTheme(theme)).toBe(true)
  })

  test.each([['solarized'], ['DARK'], [''], [null], [undefined], [1]])('refuses %j', (value) => {
    expect(isTheme(value)).toBe(false)
  })
})
