import { afterEach, describe, expect, test, vi } from 'vitest'

import { hasKeyboard } from '@/lib/hasKeyboard'

afterEach(() => vi.restoreAllMocks())

describe('hasKeyboard', () => {
  test('is true where the pointer is a mouse or trackpad', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia')
    expect(hasKeyboard()).toBe(true)
    expect(matchMedia).toHaveBeenCalledWith('(pointer: fine)')
  })

  test('is false on a touch screen', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList)
    expect(hasKeyboard()).toBe(false)
  })
})
