import { afterEach, describe, expect, test, vi } from 'vitest'

import { intFromEnv } from '@/lib/intFromEnv'

afterEach(() => vi.unstubAllEnvs())

describe('intFromEnv', () => {
  test('returns the variable when it is a positive whole number', () => {
    vi.stubEnv('ONGEA_TEST_LIMIT', '9090')
    expect(intFromEnv('ONGEA_TEST_LIMIT', 8080)).toBe(9090)
  })

  test('returns the fallback when the variable is unset', () => {
    expect(intFromEnv('ONGEA_TEST_UNSET', 8080)).toBe(8080)
  })

  test.each(['', 'abc', '0', '-5', '1.5'])('returns the fallback for %j', (value) => {
    vi.stubEnv('ONGEA_TEST_LIMIT', value)
    expect(intFromEnv('ONGEA_TEST_LIMIT', 8080)).toBe(8080)
  })
})
