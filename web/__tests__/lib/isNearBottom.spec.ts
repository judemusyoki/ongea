import { describe, expect, test } from 'vitest'

import { isNearBottom } from '@/lib/isNearBottom'

/** jsdom has no layout, so the sizes are handed over as plain numbers. */
const scroller = (scrollHeight: number, clientHeight: number, scrollTop: number) =>
  ({ scrollHeight, clientHeight, scrollTop }) as HTMLElement

describe('isNearBottom', () => {
  test('is true at the very end', () => {
    expect(isNearBottom(scroller(1_000, 400, 600))).toBe(true)
  })

  test('is true within a few lines of the end', () => {
    expect(isNearBottom(scroller(1_000, 400, 553))).toBe(true)
  })

  test('is false once scrolled further up', () => {
    expect(isNearBottom(scroller(1_000, 400, 552))).toBe(false)
    expect(isNearBottom(scroller(1_000, 400, 0))).toBe(false)
  })

  test('is true for a list too short to scroll', () => {
    expect(isNearBottom(scroller(200, 400, 0))).toBe(true)
  })
})
