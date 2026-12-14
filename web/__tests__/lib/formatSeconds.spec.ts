import { describe, expect, test } from 'vitest'

import { formatSeconds } from '@/lib/formatSeconds'

describe('formatSeconds', () => {
  test('rounds to whole seconds', () => {
    expect(formatSeconds(3_200)).toBe('3 s')
    expect(formatSeconds(3_600)).toBe('4 s')
  })

  test('never shows less than one second', () => {
    expect(formatSeconds(120)).toBe('1 s')
    expect(formatSeconds(0)).toBe('1 s')
  })
})
