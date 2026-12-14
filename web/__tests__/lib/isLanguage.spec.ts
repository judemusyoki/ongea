import { describe, expect, test } from 'vitest'

import { isLanguage } from '@/lib/isLanguage'
import { Language } from '@ongea/shared/constants/Language'

describe('isLanguage', () => {
  test('accepts every code on the shared list', () => {
    for (const code of Object.values(Language)) expect(isLanguage(code)).toBe(true)
    expect(isLanguage('sw')).toBe(true)
  })

  test('refuses anything else, including the empty "as spoken" choice', () => {
    expect(isLanguage('')).toBe(false)
    expect(isLanguage('xx')).toBe(false)
    expect(isLanguage('Danish')).toBe(false)
    expect(isLanguage('DANISH')).toBe(false)
    expect(isLanguage('toString')).toBe(false)
    expect(isLanguage(null)).toBe(false)
    expect(isLanguage(undefined)).toBe(false)
  })
})
