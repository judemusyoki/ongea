import { describe, expect, test } from 'vitest'

import { formatTime } from '@/lib/formatTime'

describe('formatTime', () => {
  test('formats an epoch timestamp as HH:MM:SS in UTC', () => {
    expect(formatTime(Date.UTC(2026, 0, 1, 9, 5, 7))).toBe('09:05:07')
    expect(formatTime(Date.UTC(2026, 11, 31, 23, 59, 59, 999))).toBe('23:59:59')
    expect(formatTime(0)).toBe('00:00:00')
  })
})
