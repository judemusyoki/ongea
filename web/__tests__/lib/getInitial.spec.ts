import { describe, expect, test } from 'vitest'

import { getInitial } from '@/lib/getInitial'

describe('getInitial', () => {
  test.each([
    ['Alice', 'A'],
    ['bob', 'B'],
    ['  carol', 'C'],
    ['Élodie', 'É'],
    ['7 of 9', '7'],
    ['', ''],
  ])('the initial of %j is %j', (name, initial) => {
    expect(getInitial(name)).toBe(initial)
  })
})
