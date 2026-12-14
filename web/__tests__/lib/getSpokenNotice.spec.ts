import { describe, expect, test } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'

import { getSpokenNotice } from '@/lib/getSpokenNotice'

describe('getSpokenNotice', () => {
  test('is empty when there is no notice', () => {
    expect(getSpokenNotice(makeState())).toBe('')
  })

  test('is the notice when nothing else says it', () => {
    expect(getSpokenNotice(makeState({ notice: 'Time limit reached' }))).toBe('Time limit reached')
  })

  test('is empty for a press refused while someone else talks, which has its own tone', () => {
    const state = makeState({ floor: makeFloor(), notice: 'Bob is talking' })
    expect(getSpokenNotice(state)).toBe('')
  })
})
