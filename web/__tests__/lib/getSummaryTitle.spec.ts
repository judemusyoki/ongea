import { describe, expect, test } from 'vitest'

import { formatClock } from '@/lib/formatClock'
import { getSummaryTitle } from '@/lib/getSummaryTitle'

describe('getSummaryTitle', () => {
  test('says when the brief covers everything', () => {
    expect(getSummaryTitle({ text: 'all quiet', since: null })).toBe(
      'Summary of the whole conversation',
    )
  })

  test('says where a brief of part of the conversation starts', () => {
    const since = new Date(2026, 11, 14, 10, 42).getTime()
    expect(getSummaryTitle({ text: 'all quiet', since })).toBe(
      `Summary since ${formatClock(since)}`,
    )
  })
})
