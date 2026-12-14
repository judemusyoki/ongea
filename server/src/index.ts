// Node
import { fileURLToPath } from 'node:url'

// Lib
import { intFromEnv } from '@/lib/intFromEnv'
import { logEvent } from '@/lib/logEvent'

// Server
import { ClaudeSummarizer } from '@/ai/ClaudeSummarizer'
import { createApp } from '@/createApp'

// Constants
import { TranscriptionSource } from '@ongea/shared/constants/TranscriptionSource'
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
const summarizer = await ClaudeSummarizer.create()

const app = createApp({
  maxTalkMs: intFromEnv('MAX_TALK_MS', DEFAULT_MAX_TALK_MS),
  historyLimit: intFromEnv('HISTORY_LIMIT', DEFAULT_HISTORY_LIMIT),
  heartbeatMs: HEARTBEAT_MS,
  maxBufferedBytes: MAX_BUFFERED_BYTES,
  summarizer: summarizer ?? undefined,
  log: logEvent,
})

app.server.listen(port, () => {
  logEvent('listening', {
    http: `http://localhost:${port}`,
    ws: `ws://localhost:${port}/ws`,
    summaries: summarizer
      ? 'on'
      : 'off (no working Anthropic credentials: run `ant auth login` or set ANTHROPIC_API_KEY)',
    transcription: TranscriptionSource.CLIENT,
  })
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    logEvent('shutdown', { signal })
    void app.close().then(() => process.exit(0))
  })
}
