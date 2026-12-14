---
paths:
  - 'server/src/**'
---

# Server Modules

## Architecture

The server is one Node process. A message travels through three layers, each in its own module:

```
attachGateway.ts   WebSocket transport → parses and validates frames, heartbeat, backpressure
hub/Hub.ts         Channels, presence, floor control, the log → no socket code
ai/                Calls to model providers, behind the Summarizer / Translator / Transcriber types
```

`createApp.ts` wires them to an HTTP server; `index.ts` reads configuration and listens.

## Module Pattern

```typescript
// Node
import { createServer } from 'node:http'

// Lib
import { sendJson } from '@/lib/sendJson'

// Server
import { attachGateway } from '@/attachGateway'
import { Hub } from '@/hub/Hub'

// Types
import type { App, AppOptions } from '@/types/app'

/** Wires the hub to an HTTP server with the WebSocket gateway attached. */
export const createApp = (options: AppOptions): App => {
  const hub = new Hub(options)
  // ...
}
```

## Rules

- Named exports only — a module exports the function or class its file is named after
- Functions are arrow-function constants; stateful things (`Hub`, `ClaudeSummarizer`) are classes
- A module's option and state types live in `@/types/<module>`, its limits in `@/constants/<module>`, its helpers in `@/lib/`
- The hub never imports `ws` or `http`. It reaches clients only through the `Connection` type, which is what lets the specs drive it with a fake connection
- The gateway never decides anything about channels or the floor. It validates, then calls the hub
- Model providers sit behind a type in `@/types/ai` (`Summarizer`, `Translator`, `Transcriber`), so the hub can be tested with a stand-in and a provider can be swapped without touching it
- Nothing reads `process.env` except `index.ts` (through `intFromEnv`, or by handing it to `chooseSpeech`). Modules take their configuration as options
- A provider client (`GroqTranscriber`, `DeepgramTranscriber`, `GeminiTranscriber`) is a class that takes its key, an optional `baseUrl` and `timeoutMs` as options, calls the provider with `fetch` under a timeout, and throws `toProviderError(...)` on a refusal. The key goes in a header, never the address
- A provider is checked once at startup (`startSpeech`, `ClaudeSummarizer.create`, `ClaudeTranslator.create`). One that fails is left out and logged, so clients are told the truth about what is available

## Protocol Messages

- Reply to a client with a typed `ServerMessage` — build the object literal where it is sent so TypeScript checks it against the union
- Error replies use the `ErrorCode` enum and a message that is safe to show the person: `{ type: 'error', code: ErrorCode.NOT_IN_CHANNEL, message: 'Join a channel first.' }`
- Never put an internal error's text into a message sent to a client. Log it with `this.log(...)` and send a fixed sentence
- A client value that ends up in a prompt must come from a fixed list. The reading language is a `Language` enum value, checked by `isLanguage` in `parseClientMessage`, and the prompt uses its name from `LANGUAGE_NAMES`
- A new message type means: add it to the union in `shared/src/types/index.ts`, validate it in `parseClientMessage` (if the client sends it), handle it in the hub's `switch`, and cover it in a spec

## Logging

- One JSON line per event through the `log` option (`logEvent` in production): `this.log('join', { channel, name })`
- Event names are lowercase snake_case nouns or past-tense verbs: `join`, `leave`, `transmission`, `summary_failed`, `translate_failed`, `transcriber_unavailable`
- Never log transcript text, audio, or credentials

## Error Handling

- A failure in a model call must not break the channel: catch it, log it, and carry on (`transcribe_failed`, `translate_failed`) or tell only the person who asked (`summary_failed`)
- Wrap provider errors that are safe to show in `SummaryError`; anything else becomes a generic sentence
- Work started for one person (a summary stream) is cancelled through its `AbortController` when they leave
- A translation is shared work (one model call per transmission per language, kept with the channel), so it is never cancelled. Before sending the result, check the listener is still on the channel and still reads that language
- The original always goes out first. A translation follows as its own `translation` message and never holds up or replaces the `transcript`
