import { afterEach, describe, expect, test, vi } from 'vitest'

import { getSocketUrl } from '@/lib/getSocketUrl'

afterEach(() => vi.unstubAllEnvs())

describe('getSocketUrl', () => {
  test("uses /ws on the page's own host by default", () => {
    expect(getSocketUrl()).toBe(`ws://${location.host}/ws`)
  })

  test('uses VITE_WS_URL when it is set', () => {
    vi.stubEnv('VITE_WS_URL', 'wss://ongea.example/ws')
    expect(getSocketUrl()).toBe('wss://ongea.example/ws')
  })
})
