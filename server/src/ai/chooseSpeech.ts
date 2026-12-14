// Lib
import { cleanEnvValue } from '@/lib/cleanEnvValue'

// Server
import { DeepgramTranscriber } from '@/ai/DeepgramTranscriber'
import { GeminiTranscriber } from '@/ai/GeminiTranscriber'
import { GroqTranscriber } from '@/ai/GroqTranscriber'

// Types
import type { Speech, SpeechEnv } from '@/types/ai'

// Constants
import { SpeechProvider } from '@/constants/SpeechProvider'

/** Picks the speech-to-text provider from whichever key is set. With more than one: Groq, then Deepgram, then Gemini. */
export const chooseSpeech = (env: SpeechEnv): Speech | null => {
  const groqKey = cleanEnvValue(env.GROQ_API_KEY)
  if (groqKey) {
    return {
      provider: SpeechProvider.GROQ,
      transcriber: new GroqTranscriber({
        apiKey: groqKey,
        language: cleanEnvValue(env.GROQ_LANGUAGE),
      }),
    }
  }
  const deepgramKey = cleanEnvValue(env.DEEPGRAM_API_KEY)
  if (deepgramKey) {
    return {
      provider: SpeechProvider.DEEPGRAM,
      transcriber: new DeepgramTranscriber({
        apiKey: deepgramKey,
        language: cleanEnvValue(env.DEEPGRAM_LANGUAGE),
      }),
    }
  }
  const geminiKey = cleanEnvValue(env.GEMINI_API_KEY)
  if (geminiKey) {
    // One code, or several separated by commas for people who mix languages: `en-US,sw-KE`.
    const languages = (env.GEMINI_LANGUAGE ?? '')
      .split(',')
      .flatMap((code) => cleanEnvValue(code) ?? [])
    return {
      provider: SpeechProvider.GEMINI,
      transcriber: new GeminiTranscriber({ apiKey: geminiKey, languages }),
    }
  }
  return null
}
