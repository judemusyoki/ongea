import { fileURLToPath } from 'node:url';
import { ClaudeSummarizer } from './ai/summarizer';
import { createApp } from './app';

// Optional .env at the repo root; real environment variables win.
try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
} catch {
  // No .env file: fine.
}

function intFromEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function log(event: string, data: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...data }));
}

const port = intFromEnv('PORT', 8080);
const summarizer = await ClaudeSummarizer.create();

const app = createApp({
  maxTalkMs: intFromEnv('MAX_TALK_MS', 30_000),
  historyLimit: intFromEnv('HISTORY_LIMIT', 200),
  heartbeatMs: 15_000,
  // About two seconds of audio.
  maxBufferedBytes: 64 * 1024,
  summarizer: summarizer ?? undefined,
  log,
});

app.server.listen(port, () => {
  log('listening', {
    http: `http://localhost:${port}`,
    ws: `ws://localhost:${port}/ws`,
    summaries: summarizer ? 'on' : 'off (no working Anthropic credentials: run `ant auth login` or set ANTHROPIC_API_KEY)',
    transcription: 'client',
  });
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    log('shutdown', { signal });
    void app.close().then(() => process.exit(0));
  });
}
