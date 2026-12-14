import { act, renderHook } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'

import { makeState } from '../helpers/makeState'

const fake = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  return {
    state: undefined as unknown,
    listeners,
    store: {
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      getSnapshot: () => fake.state,
    },
  }
})

vi.mock('@/store/store', () => ({ store: fake.store }))

import { useOngea } from '@/hooks/useOngea'

describe('useOngea', () => {
  test("returns the store's state and follows it when it changes", () => {
    fake.state = makeState({ channel: 'ops' })
    const { result } = renderHook(() => useOngea())
    expect(result.current.channel).toBe('ops')

    act(() => {
      fake.state = makeState({ channel: 'night-shift' })
      for (const listener of fake.listeners) listener()
    })
    expect(result.current.channel).toBe('night-shift')
  })
})
