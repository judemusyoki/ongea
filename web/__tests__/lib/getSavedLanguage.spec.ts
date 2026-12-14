import { describe, expect, test } from 'vitest'

import { getSavedLanguage } from '@/lib/getSavedLanguage'
import { Language } from '@ongea/shared/constants/Language'

describe('getSavedLanguage', () => {
  test('is null when nothing was saved', () => {
    expect(getSavedLanguage()).toBeNull()
  })

  test('returns the language saved on this device', () => {
    localStorage.setItem('ongea:language', 'sw')
    expect(getSavedLanguage()).toBe(Language.SWAHILI)
  })

  test('is null for "as spoken", which is saved as an empty value', () => {
    localStorage.setItem('ongea:language', '')
    expect(getSavedLanguage()).toBeNull()
  })

  test('is null for a saved value that is not on the list', () => {
    localStorage.setItem('ongea:language', 'klingon')
    expect(getSavedLanguage()).toBeNull()
  })
})
