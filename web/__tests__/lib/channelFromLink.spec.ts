import { describe, expect, test } from 'vitest'

import { channelFromLink } from '@/lib/channelFromLink'

describe('channelFromLink', () => {
  test('reads and normalises the channel after the #', () => {
    history.replaceState(null, '', '/#Night%20Shift')
    expect(channelFromLink()).toBe('night-shift')
  })

  test('is empty when the address has no channel', () => {
    history.replaceState(null, '', '/')
    expect(channelFromLink()).toBe('')
  })

  test('is empty when the address cannot be decoded', () => {
    history.replaceState(null, '', '/#%E0%A4%A')
    expect(channelFromLink()).toBe('')
  })
})
