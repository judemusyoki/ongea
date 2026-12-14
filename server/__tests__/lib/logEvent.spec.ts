import { afterEach, describe, expect, test, vi } from 'vitest'

import { logEvent } from '@/lib/logEvent'

afterEach(() => vi.restoreAllMocks())

describe('logEvent', () => {
  test('writes one JSON line with the time, the event and its data', () => {
    const write = vi.spyOn(console, 'log').mockImplementation(() => {})

    logEvent('join', { channel: 'ops', members: 2 })

    expect(write).toHaveBeenCalledTimes(1)
    const line = JSON.parse(write.mock.calls[0]![0] as string)
    expect(line).toEqual({
      time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      event: 'join',
      channel: 'ops',
      members: 2,
    })
  })

  test('works with no data', () => {
    const write = vi.spyOn(console, 'log').mockImplementation(() => {})

    logEvent('shutdown')

    expect(JSON.parse(write.mock.calls[0]![0] as string).event).toBe('shutdown')
  })
})
