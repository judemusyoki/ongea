import { afterEach, describe, expect, test, vi } from 'vitest'

import { savePreference } from '@/lib/savePreference'

afterEach(() => vi.restoreAllMocks())

describe('savePreference', () => {
  test('saves the value under the app prefix', () => {
    savePreference('channel', 'ops')
    expect(localStorage.getItem('ongea:channel')).toBe('ops')
  })

  test('does not throw when storage is blocked', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => savePreference('channel', 'ops')).not.toThrow()
  })
})
