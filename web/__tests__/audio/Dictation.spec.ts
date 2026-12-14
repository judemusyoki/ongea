import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { Dictation } from '@/audio/Dictation'
import type { Recognition, RecognitionEvent, RecognitionResult } from '@/types/dictation'

/** Stands in for the browser's speech recogniser. */
class FakeRecognition implements Recognition {
  static instances: FakeRecognition[] = []
  /** Set to make `start()` throw, as it does when the mic is busy. */
  static failToStart = false

  lang = ''
  continuous = false
  interimResults = false
  onresult: ((event: RecognitionEvent) => void) | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  start = vi.fn(() => {
    if (FakeRecognition.failToStart) throw new Error('already started')
  })
  stop = vi.fn()
  abort = vi.fn()

  constructor() {
    FakeRecognition.instances.push(this)
  }

  /** The recogniser reports its results so far, with those from `resultIndex` on being new. */
  hear(results: [text: string, isFinal: boolean][], resultIndex = 0): void {
    const list: RecognitionResult[] = results.map(([transcript, isFinal]) => ({
      isFinal,
      0: { transcript },
    }))
    this.onresult?.({ resultIndex, results: list })
  }
}

const recogniser = (): FakeRecognition => FakeRecognition.instances[0]!

beforeEach(() => {
  FakeRecognition.instances = []
  FakeRecognition.failToStart = false
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Dictation', () => {
  test('starts listening continuously, with interim results, in the browser language', () => {
    new Dictation(() => {})
    expect(recogniser().start).toHaveBeenCalledTimes(1)
    expect(recogniser().continuous).toBe(true)
    expect(recogniser().interimResults).toBe(true)
    expect(recogniser().lang).toBe(navigator.language)
  })

  test('reports the text so far: finished phrases, then the one in progress', () => {
    const onText = vi.fn()
    new Dictation(onText)

    recogniser().hear([['gate two', false]])
    expect(onText).toHaveBeenLastCalledWith('gate two')

    recogniser().hear([['gate two is clear. ', true]])
    expect(onText).toHaveBeenLastCalledWith('gate two is clear.')

    recogniser().hear(
      [
        ['gate two is clear. ', true],
        ['  moving   on', false],
      ],
      1,
    )
    expect(onText).toHaveBeenLastCalledWith('gate two is clear. moving on')
  })

  test('stop resolves with everything heard once the recogniser has ended', async () => {
    const dictation = new Dictation(() => {})
    recogniser().hear([['gate two is clear', true]])

    const stopped = dictation.stop()
    expect(recogniser().stop).toHaveBeenCalledTimes(1)

    // The last phrase often lands between `stop()` and `end`.
    recogniser().hear(
      [
        ['gate two is clear', true],
        [' over', true],
      ],
      1,
    )
    recogniser().onend?.()

    await expect(stopped).resolves.toBe('gate two is clear over')
  })

  test('stop gives up waiting after two seconds', async () => {
    vi.useFakeTimers()
    const dictation = new Dictation(() => {})
    recogniser().hear([['gate two', false]])

    const stopped = dictation.stop()
    await vi.advanceTimersByTimeAsync(2_000)

    await expect(stopped).resolves.toBe('gate two')
  })

  test('stop resolves at once when the recogniser already ended', async () => {
    const dictation = new Dictation(() => {})
    recogniser().hear([['gate two', true]])
    recogniser().onend?.()

    await expect(dictation.stop()).resolves.toBe('gate two')
    expect(recogniser().stop).not.toHaveBeenCalled()
  })

  test('stop still answers when the recogniser throws', async () => {
    const dictation = new Dictation(() => {})
    recogniser().hear([['gate two', true]])
    recogniser().stop.mockImplementation(() => {
      throw new Error('not started')
    })
    await expect(dictation.stop()).resolves.toBe('gate two')
  })

  test('abort stops the recogniser, and tolerates one that has already stopped', () => {
    const dictation = new Dictation(() => {})
    dictation.abort()
    expect(recogniser().abort).toHaveBeenCalledTimes(1)

    recogniser().abort.mockImplementation(() => {
      throw new Error('already stopped')
    })
    expect(() => dictation.abort()).not.toThrow()
  })

  test('hears nothing when the recogniser will not start', async () => {
    FakeRecognition.failToStart = true
    const dictation = new Dictation(() => {})
    await expect(dictation.stop()).resolves.toBe('')
    expect(recogniser().stop).not.toHaveBeenCalled()
    expect(() => dictation.abort()).not.toThrow()
  })

  test('hears nothing in a browser without speech recognition', async () => {
    vi.unstubAllGlobals()
    const dictation = new Dictation(() => {})
    expect(FakeRecognition.instances).toHaveLength(0)
    await expect(dictation.stop()).resolves.toBe('')
  })
})
