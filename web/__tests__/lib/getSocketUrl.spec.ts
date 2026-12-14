import { afterEach, describe, expect, test, vi } from 'vitest'

import { getSocketUrl } from '@/lib/getSocketUrl'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('getSocketUrl', () => {
  describe('with no VITE_WS_URL', () => {
    test("uses /ws on the page's own host", () => {
      expect(getSocketUrl()).toBe(`ws://${location.host}/ws`)
    })

    test('uses a secure socket when the page is served over https', () => {
      vi.stubGlobal('location', { protocol: 'https:', host: 'ongea.example' })
      expect(getSocketUrl()).toBe('wss://ongea.example/ws')
    })

    test.each(['', '   '])('treats a blank setting (%j) as not set', (blank) => {
      vi.stubEnv('VITE_WS_URL', blank)
      expect(getSocketUrl()).toBe(`ws://${location.host}/ws`)
    })
  })

  describe('with VITE_WS_URL', () => {
    test.each([
      ['a full socket address, unchanged', 'wss://ongea.example/ws', 'wss://ongea.example/ws'],
      ["the server's web address", 'https://ongea.example', 'wss://ongea.example/ws'],
      ['a web address with a trailing slash', 'https://ongea.example/', 'wss://ongea.example/ws'],
      ['a plain http address with a port', 'http://localhost:8080', 'ws://localhost:8080/ws'],
      ['a socket address with no path', 'wss://ongea.example', 'wss://ongea.example/ws'],
      [
        'an address with its own path',
        'https://ongea.example/socket',
        'wss://ongea.example/socket',
      ],
      ['an address with spaces around it', '  https://ongea.example \n', 'wss://ongea.example/ws'],
    ])('accepts %s', (_case, configured, expected) => {
      vi.stubEnv('VITE_WS_URL', configured)
      expect(getSocketUrl()).toBe(expected)
    })

    test.each([
      ['the name pasted in with the value', 'VITE_WS_URL = wss://ongea.example/ws'],
      ['a host with no scheme', 'ongea.example'],
      ['an address that is not a web or socket address', 'ftp://ongea.example'],
    ])('refuses %s, naming the setting', (_case, configured) => {
      vi.stubEnv('VITE_WS_URL', configured)
      expect(() => getSocketUrl()).toThrow(`VITE_WS_URL is not a server address: "${configured}"`)
    })
  })
})
