import { describe, expect, test } from 'vitest'

import { makeState } from '../helpers/makeState'

import { getArrivalNotice } from '@/lib/getArrivalNotice'

describe('getArrivalNotice', () => {
  test('is empty when nothing was missed', () => {
    expect(getArrivalNotice(makeState())).toBe('')
  })

  test('counts what was said while I was away', () => {
    const state = makeState({ missed: { since: 1_700_000_000_000, count: 3 } })
    expect(getArrivalNotice(state)).toBe('3 transmissions while you were away.')
  })

  test('counts what was already there on a first visit', () => {
    const state = makeState({ missed: { since: 0, count: 1 } })
    expect(getArrivalNotice(state)).toBe('1 transmission before you joined.')
  })

  test('says where the catch-up button is when the server can write briefs', () => {
    const state = makeState({ missed: { since: 0, count: 2 }, summariesEnabled: true })
    expect(getArrivalNotice(state)).toBe(
      '2 transmissions before you joined. The Catch me up button is in the conversation.',
    )
  })
})
