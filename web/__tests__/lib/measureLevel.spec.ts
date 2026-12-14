import { describe, expect, test } from 'vitest'

import { measureLevel } from '@/lib/measureLevel'

const frameOf = (sample: number, length = 640): ArrayBuffer =>
  Int16Array.from({ length }, () => sample).buffer

describe('measureLevel', () => {
  test('silence is zero', () => {
    expect(measureLevel(frameOf(0))).toBe(0)
  })

  test('quiet speech lands part-way up the meter', () => {
    // A constant 10% of full scale has an RMS of 0.1, which the gain of 5 scales to 0.5.
    expect(measureLevel(frameOf(3277))).toBeCloseTo(0.5, 2)
  })

  test('loud audio is capped at one', () => {
    expect(measureLevel(frameOf(32767))).toBe(1)
  })

  test('an empty frame is zero, not NaN', () => {
    expect(measureLevel(new ArrayBuffer(0))).toBe(0)
  })
})
