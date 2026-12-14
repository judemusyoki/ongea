import { afterEach, describe, expect, test, vi } from 'vitest'

import { isDictationSupported } from '@/lib/isDictationSupported'

afterEach(() => vi.unstubAllGlobals())

describe('isDictationSupported', () => {
  test('is false without speech recognition and true with it', () => {
    expect(isDictationSupported()).toBe(false)
    vi.stubGlobal('webkitSpeechRecognition', class {})
    expect(isDictationSupported()).toBe(true)
  })
})
