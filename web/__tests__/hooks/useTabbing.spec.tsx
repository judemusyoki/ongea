import { renderHook } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'

import { useTabbing } from '@/hooks/useTabbing'

describe('useTabbing', () => {
  test('is false until Tab is pressed', async () => {
    const user = userEvent.setup()
    const { result } = renderHook(() => useTabbing())
    expect(result.current.current).toBe(false)

    await user.keyboard('a[Space]{Enter}')
    expect(result.current.current).toBe(false)

    await user.tab()
    expect(result.current.current).toBe(true)
  })

  test('stays true through other keys, and Shift+Tab counts too', async () => {
    const user = userEvent.setup()
    const { result } = renderHook(() => useTabbing())

    await user.tab({ shift: true })
    await user.keyboard('[Space]')
    expect(result.current.current).toBe(true)
  })

  test('is false again once a mouse or finger presses anything', async () => {
    const user = userEvent.setup()
    const { result } = renderHook(() => useTabbing())
    await user.tab()

    await user.pointer({ keys: '[MouseLeft]', target: document.body })
    expect(result.current.current).toBe(false)
  })

  test('stops listening once removed', async () => {
    const user = userEvent.setup()
    const { result, unmount } = renderHook(() => useTabbing())
    unmount()

    await user.tab()
    expect(result.current.current).toBe(false)
  })
})
