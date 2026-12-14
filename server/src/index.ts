// Node
import { fileURLToPath } from 'node:url'

// Lib
import { intFromEnv } from '@/lib/intFromEnv'
import { logEvent } from '@/lib/logEvent'

// Server
import { chooseSpeech } from '@/ai/chooseSpeech'
import { ClaudeSummarizer } from '@/ai/ClaudeSummarizer'
import { ClaudeTranslator } from '@/ai/ClaudeTranslator'
import { startSpeech } from '@/ai/startSpeech'
import { createApp } from '@/createApp'

// Constants
import {
  DEFAULT_HISTORY_LIMIT,
  DEFAULT_MAX_TALK_MS,
  DEFAULT_PORT,
  HEARTBEAT_MS,
  MAX_BUFFERED_BYTES,
} from '@/constants/defaults'

// Optional .env at the repo root; real environment variables win.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
} catch {
  // No .env file: fine.
}

const port = intFromEnv('PORT', DEFAULT_PORT)
const [summarizer, translator, speech] = await Promise.all([
  ClaudeSummarizer.create(),
  ClaudeTranslator.create(),
  startSpeech(chooseSpeech(process.env), (provider, reason) =>
    logEvent('transcriber_unavailable', { provider, reason }),
  ),
])

const app = createApp({
  maxTalkMs: intFromEnv('MAX_TALK_MS', DEFAULT_MAX_TALK_MS),
  historyLimit: intFromEnv('HISTORY_LIMIT', DEFAULT_HISTORY_LIMIT),
  heartbeatMs: HEARTBEAT_MS,
  maxBufferedBytes: MAX_BUFFERED_BYTES,
  summarizer: summarizer ?? undefined,
  translator: translator ?? undefined,
  transcriber: speech?.transcriber,
  log: logEvent,
})

app.server.listen(port, () => {
  logEvent('listening', {
    http: `http://localhost:${port}`,
    ws: `ws://localhost:${port}/ws`,
    summaries: summarizer
      ? 'on'
      : 'off (no working Anthropic credentials: run `ant auth login` or set ANTHROPIC_API_KEY)',
    translations: translator ? 'on' : 'off (same credentials as summaries)',
    transcription: speech
      ? `server (${speech.provider})`
      : "each speaker's browser (set GEMINI_API_KEY, GROQ_API_KEY or DEEPGRAM_API_KEY to transcribe on the server)",
  })
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    logEvent('shutdown', { signal })
    void app.close().then(() => process.exit(0))
  })
}
