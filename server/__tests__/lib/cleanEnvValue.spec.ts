import { describe, expect, test } from 'vitest'

import { cleanEnvValue } from '@/lib/cleanEnvValue'

describe('cleanEnvValue', () => {
  test('removes the space around a value', () => {
    expect(cleanEnvValue('  sw-KE \n')).toBe('sw-KE')
  })

  test.each([undefined, '', '   '])('treats %j as not set', (value) => {
    expect(cleanEnvValue(value)).toBeUndefined()
  })
})
