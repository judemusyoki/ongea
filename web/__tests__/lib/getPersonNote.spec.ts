import { describe, expect, test } from 'vitest'

import { getPersonNote } from '@/lib/getPersonNote'

describe('getPersonNote', () => {
  test('someone with the floor is talking', () => {
    expect(getPersonNote(true, false)).toBe('talking')
  })

  test('everyone else hears me while I am on air', () => {
    expect(getPersonNote(false, true)).toBe('hears you')
  })

  test('otherwise they are listening', () => {
    expect(getPersonNote(false, false)).toBe('listening')
  })
})
