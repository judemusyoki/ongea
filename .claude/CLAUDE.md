# Ongea Sasa

Push-to-talk voice channels: join a channel, hold a button, and everyone else on the channel hears you. One person talks at a time. Every transmission is logged with a transcript, so an LLM can brief anyone who missed it and translate it for anyone who reads another language.

The product is called **Ongea Sasa** (Swahili for "talk now"): that is the name in the page title, the join screen and the docs, and it is live at https://ongea-sasa.vercel.app. In code the short form stays: the repository and packages are `ongea` / `@ongea/*`, the store is `OngeaStore`, the server on Render is `ongea-server`.

## Tech Stack

- **Language**: TypeScript 6.0 (strict mode), ES modules, Node 22+
- **Monorepo**: npm workspaces — `shared`, `server`, `web`
- **Server**: Node `http` + `ws` (WebSocket), run with `tsx`
- **AI**: Anthropic SDK (`@anthropic-ai/sdk`) for catch-up summaries and transcript translation; speech-to-text through Gemini, Groq or Deepgram over plain `fetch`
- **Web client**: React 19 + Vite, hand-written CSS (no component library), four themes (dark, light, 90s, basic) switched with `data-theme` on `<html>`
- **Unit & component tests**: Vitest (jsdom + `@testing-library/react` for the web client)
- **E2E tests**: Playwright (server specs, and browser specs in Chromium)
- **Lint / format**: ESLint 10 (flat config) + Prettier
- **Git hooks**: husky pre-commit (format → test → lint → typecheck → build)

## Commands

```bash
npm run dev              # Server on :8080 and web client on :5173, both restart on change
npm start                # Server only, no watch
npm run build            # Production build of the web client (web/dist)
npm run lint             # ESLint
npm run format           # Prettier check
npm run format:fix       # Prettier fix
npm test                 # Vitest, server then web (run once)
npm run test:watch -w @ongea/web   # Vitest watch mode, one workspace at a time
npm run test:e2e         # Playwright E2E tests
npm run test:e2e:ui      # Playwright UI mode
npm run test:e2e:debug   # Playwright debug mode
npm run crowd -- ops 10  # 10 mock listeners join channel "ops" and take turns talking (needs the server running)
npm run typecheck        # tsc --noEmit for every workspace
```

## Path Alias

`@/*` maps to `./src/*` inside each workspace (`server/src`, `web/src`). The shared package is imported by name: `@ongea/shared/types` and `@ongea/shared/constants/<Name>`. Every local import uses one of these — never a relative path.

```typescript
// Node
import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'

// Third-party
import { WebSocket, WebSocketServer } from 'ws'

// Lib
import { parseClientMessage } from '@/lib/parseClientMessage'
import { toBuffer } from '@/lib/toBuffer'

// Server
import type { Hub } from '@/hub/Hub'

// Types
import type { ClientMessage } from '@ongea/shared/types'
import type { GatewayOptions } from '@/types/gateway'

// Constants
import { ErrorCode } from '@ongea/shared/constants/ErrorCode'
import { MAX_PAYLOAD_BYTES } from '@/constants/gateway'
```

## Architecture

```
shared/src/                # The wire protocol, used by both sides ("global" code)
├── constants/             # AUDIO format, protocol enums and the language list — one export per file
└── types/index.ts         # Message and record types
server/src/
├── index.ts               # Entry point: reads configuration, starts listening
├── createApp.ts           # HTTP server (/health, /api/channels) with the gateway attached
├── attachGateway.ts       # WebSocket transport: validation, heartbeat, backpressure
├── hub/Hub.ts             # Channels, presence, floor control, transmission log
├── ai/                    # ClaudeSummarizer, ClaudeTranslator; the Gemini, Groq and Deepgram transcribers; chooseSpeech, startSpeech
├── constants/             # Limits and defaults, grouped by module
├── lib/                   # One small function per file
└── types/                 # Option and state types, grouped by module
server/__tests__/          # Vitest specs, mirroring server/src
web/src/
├── main.tsx               # Entry point: mounts <App />
├── App.tsx                # Join screen or channel screen, from the store's state
├── components/            # JoinScreen, ChannelScreen, People, Roster, Bars, TalkButton, Log, AwayMarker, Brief, Words, LanguageMenu, SaveRecord, Printout, InviteButton, ThemeSwitch, Mesh
├── hooks/                 # useOngea (the store's state), useSecondsLeft, useWash (where a button's hover ink starts), usePlaces (how many people the crowded row fits)
├── store/                 # OngeaStore (socket + state machine) and the `store` singleton
├── audio/                 # AudioEngine (mic capture, playback, tones), Dictation (speech-to-text)
├── constants/             # UI enums (TalkPhase, TalkMode, Screen, Theme…) and limits, grouped by module
├── lib/                   # One small function per file
├── types/                 # State and browser-API types, grouped by module
└── styles.css             # The whole stylesheet: one block of variables per theme
web/public/                # capture-worklet.js: the mic worklet, served as-is
web/__tests__/             # Vitest specs, mirroring web/src, plus helpers/
e2e/                       # Playwright specs: server.spec.ts (no browser), the rest in Chromium; helpers/; crowd.ts (the `npm run crowd` script)
docs/                      # Architecture page and its rendered images
```

Each workspace keeps its own co-located folders:

- `components/` — UI components (web)
- `hooks/` — custom hooks (web)
- `lib/` — utility functions
- `types/` — TypeScript types
- `constants/` — constants and enums

Code used by both the server and the web client lives in `shared/`. Promote something there only when both sides need it.

## Global Conventions

### Naming

- **Files**: Match the export name — `Hub.ts`, `createApp.ts`, `parseClientMessage.ts`, `ErrorCode.ts`
- **Components**: PascalCase — `TalkButton`, `JoinScreen`
- **Functions**: camelCase verbs — `createApp`, `attachGateway`, `buildSummaryPrompt`
- **Classes**: PascalCase — `Hub`, `ClaudeSummarizer`
- **Types**: PascalCase — `Member`, `Transmission`, `HubOptions`
- **Type files**: lowercase module name — `hub.ts`, `gateway.ts`, `ai.ts`
- **Enums**: PascalCase name, UPPER_SNAKE_CASE values — `ReleaseReason.TIMEOUT`
- **Constants**: UPPER_SNAKE_CASE — `MAX_PAYLOAD_BYTES`, `CHANNEL_PATTERN`

### Import Order

Each group gets a comment heading (`// Node`, `// Lib`, …) and a blank line before the next.

1. `'use client'`-style directives, if any
2. Node built-ins (`node:*`)
3. React
4. Third-party libraries
5. Lib (`@/lib/...`)
6. Server modules (`@/hub/...`, `@/ai/...`, `@/createApp`) — server only
7. Store (`@/store/...`), then Audio (`@/audio/...`) — web only
8. Hooks (`@/hooks/...`) — web only
9. Components (`@/components/...`) — web only
10. Types (`@ongea/shared/types`, then `@/types/...`)
11. Constants (`@ongea/shared/constants/...`, then `@/constants/...`)
12. Styles (`@/styles.css`) — web only, in `main.tsx`

### Code Style (Prettier)

- No semicolons
- Single quotes, JSX single quotes
- 2-space indent, 100 char print width
- Trailing commas everywhere
- Arrow parens always

### Do

- Use the `@/` alias (or `@ongea/shared/...`) for **every** local import — never relative paths (`../`, `./`), even for a sibling file in the same folder. ESLint enforces this in `src/`.
  - `import { Hub } from './hub/Hub'` → `import { Hub } from '@/hub/Hub'`
  - `import { formatTime } from './formatTime'` → `import { formatTime } from '@/lib/formatTime'`
  - Inside `shared/`, import by package name: `@ongea/shared/constants/ErrorCode`. (`@/` there would resolve against whichever workspace is compiling it.)
- Use `import type` for anything used only as a type (`verbatimModuleSyntax` is on).
- Use `type` for object shapes, never `interface`.
- Use the enums in `@ongea/shared/constants/` for protocol values — `ErrorCode.BAD_MESSAGE`, never the string `'bad_message'`.
- Write functions as arrow-function constants with named exports.
- Validate everything that arrives over the socket in `parseClientMessage` before the hub sees it.
- Keep the hub free of transport code: it talks to clients only through the `Connection` type.
- Keep socket and audio code out of components: they render the store's state and call its methods (`store.press()`, `store.leave()`, `store.setTheme()`).

### Don't

- Don't add barrel files (`index.ts` that re-exports) — import each file directly. `types/index.ts` in `shared/` holds the types themselves; it is not a barrel.
- Don't use default exports for functions, classes, constants or types (components use default export).
- Don't put more than one function in a `lib/` file.
- Don't log tokens, keys or other credential material — ESLint blocks credential-shaped names in `console.*` calls.
- Don't change a message in `shared/src/types/index.ts` without updating both the server and the client: it is the contract between them.

### The message `type` field

`ClientMessage` and `ServerMessage` are discriminated unions tagged by a string literal (`type: 'join'`, `type: 'floor_granted'`). Those tags stay string literals so TypeScript can narrow on them in a `switch`. Every other fixed set of protocol values is an enum.

## Environment Variables

All optional. Copy `.env.example` to `.env` at the repo root.

- `PORT` — HTTP and WebSocket port (default `8080`)
- `MAX_TALK_MS` — Longest single transmission (default `30000`)
- `HISTORY_LIMIT` — Transmissions kept per channel (default `200`)
- `ANTHROPIC_API_KEY` — Turns on AI catch-up summaries and transcript translation (the "Read in" menu)
- `GEMINI_API_KEY`, `GROQ_API_KEY`, `DEEPGRAM_API_KEY` — Any one moves speech-to-text to the server (with several set: Groq, then Deepgram, then Gemini). With none, each speaker's browser transcribes
- `GEMINI_LANGUAGE`, `GROQ_LANGUAGE`, `DEEPGRAM_LANGUAGE` — Optional language hint for the matching provider
- `E2E_SERVER_URL` — Server the Playwright specs run against (default `http://localhost:8080`)
- `E2E_WEB_URL` — Web client the Playwright specs run against (default `http://localhost:5173`)
- `ONGEA_SERVER` — Server the Vite dev server proxies `/ws` and `/api` to (default `http://localhost:8080`)
- `VITE_WS_URL` — The server's address, baked into a deployed web build, for when the page and the server are on different hosts. Either form works: the plain web address (`https://ongea-server.onrender.com`) or the full socket address (`wss://ongea-server.onrender.com/ws`). Unset, the client uses `/ws` on its own host.
