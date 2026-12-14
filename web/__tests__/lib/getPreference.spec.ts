import { afterEach, describe, expect, test, vi } from 'vitest'

import { getPreference } from '@/lib/getPreference'

afterEach(() => vi.restoreAllMocks())

describe('getPreference', () => {
  test('reads a value saved under the app prefix', () => {
    localStorage.setItem('ongea:name', 'Alice')
    expect(getPreference('name')).toBe('Alice')
  })

  test('returns null when nothing is saved', () => {
    expect(getPreference('name')).toBeNull()
  })

  test('returns null instead of throwing when storage is blocked', () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(getPreference('name')).toBeNull()
  })
})
