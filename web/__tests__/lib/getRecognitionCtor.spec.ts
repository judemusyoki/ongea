import { afterEach, describe, expect, test, vi } from 'vitest'

import { getRecognitionCtor } from '@/lib/getRecognitionCtor'

afterEach(() => vi.unstubAllGlobals())

describe('getRecognitionCtor', () => {
  test('is undefined in a browser without speech recognition', () => {
    expect(getRecognitionCtor()).toBeUndefined()
  })

  test('finds the standard name', () => {
    class Standard {}
    vi.stubGlobal('SpeechRecognition', Standard)
    expect(getRecognitionCtor()).toBe(Standard)
  })

  test('falls back to the webkit name', () => {
    class Webkit {}
    vi.stubGlobal('webkitSpeechRecognition', Webkit)
    expect(getRecognitionCtor()).toBe(Webkit)
  })
})
