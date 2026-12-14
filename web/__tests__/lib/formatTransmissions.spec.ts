import { describe, expect, test } from 'vitest'

import { formatTransmissions } from '@/lib/formatTransmissions'

describe('formatTransmissions', () => {
  test.each([
    [0, '0 transmissions'],
    [1, '1 transmission'],
    [2, '2 transmissions'],
    [140, '140 transmissions'],
  ])('%i is written as %j', (count, text) => {
    expect(formatTransmissions(count)).toBe(text)
  })
})
