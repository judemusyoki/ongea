import { describe, expect, test } from 'vitest'

import { formatDay } from '@/lib/formatDay'

describe('formatDay', () => {
  test('writes the date out with its year', () => {
    const text = formatDay(new Date(2026, 11, 14, 9, 5).getTime())
    expect(text).toContain('2026')
    expect(text).toContain('14')
  })
})
