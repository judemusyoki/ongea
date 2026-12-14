import { describe, expect, test } from 'vitest'

import { countPlaces } from '@/lib/countPlaces'

describe('countPlaces', () => {
  test('counts the places that fit on one row, gaps included', () => {
    // 5 places of 56 with 4 gaps of 8 is 312; a sixth needs 376.
    expect(countPlaces({ width: 312, slot: 56, gap: 8, rows: 1 })).toBe(5)
    expect(countPlaces({ width: 375, slot: 56, gap: 8, rows: 1 })).toBe(5)
    expect(countPlaces({ width: 376, slot: 56, gap: 8, rows: 1 })).toBe(6)
  })

  test('multiplies by the number of rows', () => {
    expect(countPlaces({ width: 312, slot: 56, gap: 8, rows: 2 })).toBe(10)
    expect(countPlaces({ width: 400, slot: 92, gap: 8, rows: 4 })).toBe(16)
  })

  test('never has fewer than two: one person and "+N"', () => {
    expect(countPlaces({ width: 60, slot: 56, gap: 8, rows: 1 })).toBe(2)
    expect(countPlaces({ width: 0, slot: 56, gap: 8, rows: 1 })).toBe(2)
  })

  test('takes one row and no gap when the stylesheet gives neither', () => {
    expect(countPlaces({ width: 280, slot: 56, gap: NaN, rows: NaN })).toBe(5)
  })

  test('has room for everyone when the stylesheet has not said how wide a place is', () => {
    expect(countPlaces({ width: 312, slot: NaN, gap: 8, rows: 2 })).toBe(Infinity)
    expect(countPlaces({ width: 312, slot: 0, gap: 8, rows: 2 })).toBe(Infinity)
  })
})
