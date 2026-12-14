import { afterEach, describe, expect, test, vi } from 'vitest'

import { getReconnectDelay } from '@/lib/getReconnectDelay'

afterEach(() => vi.restoreAllMocks())

describe('getReconnectDelay', () => {
  test('doubles from half a second and stops at eight seconds', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect([0, 1, 2, 3, 4, 5, 10].map(getReconnectDelay)).toEqual([
      500, 1_000, 2_000, 4_000, 8_000, 8_000, 8_000,
    ])
  })

  test('adds up to 300 ms of jitter', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    expect(getReconnectDelay(0)).toBe(650)
  })
})
