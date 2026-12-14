import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { makeFloor } from '../helpers/makeState'
import { useSecondsLeft } from '@/hooks/useSecondsLeft'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T09:00:00Z'))
})

afterEach(() => vi.useRealTimers())

describe('useSecondsLeft', () => {
  test('is null when nobody is talking', () => {
    const { result } = renderHook(() => useSecondsLeft(null, 30_000))
    expect(result.current).toBeNull()
  })

  test('counts down from the talk limit while someone is talking', () => {
    const floor = makeFloor({ receivedAt: Date.now() })
    const { result } = renderHook(() => useSecondsLeft(floor, 30_000))
    expect(result.current).toBe(30)

    act(() => vi.advanceTimersByTime(4_250))
    expect(result.current).toBe(26)
  })

  test('stops at zero', () => {
    const floor = makeFloor({ receivedAt: Date.now() })
    const { result } = renderHook(() => useSecondsLeft(floor, 2_000))

    act(() => vi.advanceTimersByTime(5_000))
    expect(result.current).toBe(0)
  })
})
