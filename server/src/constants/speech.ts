/** How long a speech-to-text request may take before it is given up on. */
export const SPEECH_TIMEOUT_MS = 15_000

/** How much of a provider's error reply is kept for the log. */
export const ERROR_DETAIL_MAX_CHARS = 200

/** Length of the silent clip sent at startup to check that the provider and its key work. */
export const PROBE_CLIP_MS = 1_000

export const DEEPGRAM_BASE_URL = 'https://api.deepgram.com'
export const DEEPGRAM_MODEL = 'nova-3'

export const GROQ_BASE_URL = 'https://api.groq.com'
/** The fast multilingual model; radio traffic is short and people mix languages. */
export const GROQ_MODEL = 'whisper-large-v3-turbo'

export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com'
/** Google's dedicated speech-to-text model, not a chat model asked to transcribe: it will not answer or embellish what it hears. */
export const GEMINI_MODEL = 'gemini-transcribe-1'
