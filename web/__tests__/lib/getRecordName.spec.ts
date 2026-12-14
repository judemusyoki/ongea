import { describe, expect, test } from 'vitest'

import { getRecordName } from '@/lib/getRecordName'

describe('getRecordName', () => {
  test('names the channel and the day on this device', () => {
    expect(getRecordName('ops', new Date(2026, 11, 14, 9, 5).getTime())).toBe(
      'ongea-ops-2026-12-14',
    )
  })

  test('pads a single-digit month and day', () => {
    expect(getRecordName('gate-2', new Date(2026, 0, 3, 23, 59).getTime())).toBe(
      'ongea-gate-2-2026-01-03',
    )
  })
})
