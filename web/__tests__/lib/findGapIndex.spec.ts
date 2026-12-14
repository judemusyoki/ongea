import { describe, expect, test } from 'vitest'

import { makeTransmission } from '../helpers/makeState'
import { findGapIndex } from '@/lib/findGapIndex'

const log = [
  makeTransmission({ id: 'a', startedAt: 1_000 }),
  makeTransmission({ id: 'b', startedAt: 2_000 }),
  makeTransmission({ id: 'c', startedAt: 3_000 }),
]

describe('findGapIndex', () => {
  test('is -1 when I missed nothing', () => {
    expect(findGapIndex(log, null)).toBe(-1)
  })

  test('is the first entry logged after I was last here', () => {
    expect(findGapIndex(log, { since: 1_000, count: 2 })).toBe(1)
    expect(findGapIndex(log, { since: 2_500, count: 1 })).toBe(2)
  })

  test('is the start of the log for someone who has never been here', () => {
    expect(findGapIndex(log, { since: 0, count: 3 })).toBe(0)
  })

  test('is the end of the log when nothing came after', () => {
    expect(findGapIndex(log, { since: 3_000, count: 0 })).toBe(3)
    expect(findGapIndex([], { since: 0, count: 0 })).toBe(0)
  })
})
