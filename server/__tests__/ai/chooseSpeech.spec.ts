import { describe, expect, test } from 'vitest'

import { chooseSpeech } from '@/ai/chooseSpeech'
import { DeepgramTranscriber } from '@/ai/DeepgramTranscriber'
import { GeminiTranscriber } from '@/ai/GeminiTranscriber'
import { GroqTranscriber } from '@/ai/GroqTranscriber'
import { SpeechProvider } from '@/constants/SpeechProvider'

describe('chooseSpeech', () => {
  test('no key means no server transcription', () => {
    expect(chooseSpeech({})).toBeNull()
  })

  test('a blank key counts as no key', () => {
    expect(
      chooseSpeech({ GROQ_API_KEY: '  ', DEEPGRAM_API_KEY: '', GEMINI_API_KEY: '\n' }),
    ).toBeNull()
  })

  test('follows whichever key is set', () => {
    const groq = chooseSpeech({ GROQ_API_KEY: 'g' })
    expect(groq?.provider).toBe(SpeechProvider.GROQ)
    expect(groq?.transcriber).toBeInstanceOf(GroqTranscriber)

    const deepgram = chooseSpeech({ DEEPGRAM_API_KEY: 'd' })
    expect(deepgram?.provider).toBe(SpeechProvider.DEEPGRAM)
    expect(deepgram?.transcriber).toBeInstanceOf(DeepgramTranscriber)

    const gemini = chooseSpeech({ GEMINI_API_KEY: 'x', GEMINI_LANGUAGE: ' en-US, sw-KE ,' })
    expect(gemini?.provider).toBe(SpeechProvider.GEMINI)
    expect(gemini?.transcriber).toBeInstanceOf(GeminiTranscriber)
  })

  test('with more than one key: Groq, then Deepgram, then Gemini', () => {
    const all = { GROQ_API_KEY: 'g', DEEPGRAM_API_KEY: 'd', GEMINI_API_KEY: 'x' }
    expect(chooseSpeech(all)?.provider).toBe(SpeechProvider.GROQ)
    expect(chooseSpeech({ ...all, GROQ_API_KEY: '' })?.provider).toBe(SpeechProvider.DEEPGRAM)
    expect(chooseSpeech({ GEMINI_API_KEY: 'x', DEEPGRAM_API_KEY: 'd' })?.provider).toBe(
      SpeechProvider.DEEPGRAM,
    )
  })
})
