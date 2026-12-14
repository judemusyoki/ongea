import { describe, expect, test } from 'vitest'

import { formatClock } from '@/lib/formatClock'

describe('formatClock', () => {
  test('gives the time of day to the minute', () => {
    const text = formatClock(new Date(2026, 11, 14, 9, 5, 40).getTime())
    expect(text).toMatch(/0?9\D05/)
    expect(text).not.toContain('40')
  })
})
