import { describe, expect, test, vi } from 'vitest'

import { startSpeech } from '@/ai/startSpeech'
import type { Speech } from '@/types/ai'
import { SpeechProvider } from '@/constants/SpeechProvider'

describe('startSpeech', () => {
  test('keeps a provider that transcribes a one-second silent clip', async () => {
    const transcribe = vi.fn().mockResolvedValue('')
    const working: Speech = { provider: SpeechProvider.GROQ, transcriber: { transcribe } }

    expect(await startSpeech(working)).toBe(working)

    expect(transcribe).toHaveBeenCalledTimes(1)
    const [clip, sampleRate] = transcribe.mock.calls[0]!
    expect(sampleRate).toBe(16_000)
    expect(clip, 'one second of 16-bit audio').toHaveLength(32_000)
    expect(
      (clip as Buffer).every((byte) => byte === 0),
      'silence',
    ).toBe(true)
  })

  test('drops a provider that fails the check, and reports why', async () => {
    const broken: Speech = {
      provider: SpeechProvider.GROQ,
      transcriber: { transcribe: () => Promise.reject(new Error('Groq answered 401')) },
    }
    const onUnavailable = vi.fn()

    expect(await startSpeech(broken, onUnavailable)).toBeNull()
    expect(onUnavailable).toHaveBeenCalledExactlyOnceWith(SpeechProvider.GROQ, 'Groq answered 401')
  })

  test('reports a failure that is not an Error as text', async () => {
    const broken: Speech = {
      provider: SpeechProvider.GEMINI,
      transcriber: { transcribe: () => Promise.reject('offline') },
    }
    const onUnavailable = vi.fn()

    expect(await startSpeech(broken, onUnavailable)).toBeNull()
    expect(onUnavailable).toHaveBeenCalledExactlyOnceWith(SpeechProvider.GEMINI, 'offline')
  })

  test('drops a failing provider quietly when nobody is listening for the reason', async () => {
    const broken: Speech = {
      provider: SpeechProvider.DEEPGRAM,
      transcriber: { transcribe: () => Promise.reject(new Error('down')) },
    }
    expect(await startSpeech(broken)).toBeNull()
  })

  test('with no provider configured there is nothing to start', async () => {
    expect(await startSpeech(null)).toBeNull()
  })
})
