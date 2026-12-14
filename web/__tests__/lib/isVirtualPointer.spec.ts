import { afterEach, describe, expect, test, vi } from 'vitest'

import { isVirtualPointer } from '@/lib/isVirtualPointer'
import type { PointerShape } from '@/types/talk'

const press = (overrides: Partial<PointerShape> = {}): PointerShape => ({
  width: 1,
  height: 1,
  pressure: 0.5,
  detail: 0,
  pointerType: 'mouse',
  ...overrides,
})

const onAndroid = () =>
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 16)')

afterEach(() => vi.restoreAllMocks())

describe('isVirtualPointer', () => {
  test('is false for a mouse press and for a finger', () => {
    expect(isVirtualPointer(press())).toBe(false)
    expect(isVirtualPointer(press({ width: 23, height: 23, pointerType: 'touch' }))).toBe(false)
  })

  test('is true for a press with no size, which is how a screen reader presses', () => {
    expect(isVirtualPointer(press({ width: 0, height: 0, pressure: 0 }))).toBe(true)
  })

  test('is false for a mouse that reports no pressure, as long as it has a size', () => {
    expect(isVirtualPointer(press({ pressure: 0 }))).toBe(false)
  })

  test('on Android, is true for the one-pixel mouse press with no pressure that TalkBack sends', () => {
    onAndroid()
    expect(isVirtualPointer(press({ pressure: 0 }))).toBe(true)
  })

  test('on Android, is false for a real mouse and for a finger, even one that reports no size', () => {
    onAndroid()
    expect(isVirtualPointer(press())).toBe(false)
    expect(isVirtualPointer(press({ width: 0, height: 0, pointerType: 'touch' }))).toBe(false)
  })
})
