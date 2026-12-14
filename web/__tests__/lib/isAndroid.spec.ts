import { afterEach, describe, expect, test, vi } from 'vitest'

import { isAndroid } from '@/lib/isAndroid'

afterEach(() => vi.restoreAllMocks())

describe('isAndroid', () => {
  test('is true for an Android browser', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36',
    )
    expect(isAndroid()).toBe(true)
  })

  test('is false for an iPhone and for a desktop browser', () => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get')
    agent.mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Safari/604.1')
    expect(isAndroid()).toBe(false)
    agent.mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0 Safari/537.36',
    )
    expect(isAndroid()).toBe(false)
  })
})
