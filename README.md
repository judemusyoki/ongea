# Ongea

A push-to-talk voice channel: join a channel, hold a button, and everyone else on the channel hears you. One person talks at a time. Each transmission is logged with a transcript, so the channel has a memory that an LLM can summarise for people who missed it.

This repository holds the server and the web client.

## Run it

Needs Node 22.

```bash
npm install
npm run dev        # server on :8080 and web client on :5173, both restart on change
```

Open http://localhost:5173, enter a name and join a channel. Open it again in a second window (or send someone the invite link) to have someone to talk to. Hold the round button, or the space bar, to talk.

The browser asks for the microphone when you join. Without it you can still listen.

To check the server on its own:

```bash
curl http://localhost:8080/health
curl http://localhost:8080/api/channels
```

Clients connect by WebSocket at `ws://localhost:8080/ws`. In development the web client reaches it through the Vite dev server, so the page and the socket share an address.

Configuration is optional. Copy `.env.example` to `.env` to change it.

| Variable            | Default | Meaning                                                            |
| ------------------- | ------- | ------------------------------------------------------------------ |
| `PORT`              | `8080`  | HTTP and WebSocket port                                            |
| `MAX_TALK_MS`       | `30000` | Longest single transmission before the server takes the floor back |
| `HISTORY_LIMIT`     | `200`   | Transmissions kept per channel                                     |
| `ANTHROPIC_API_KEY` | unset   | Turns on AI summaries (`ant auth login` works too)                 |

The startup log line says whether summaries are on.

## Checks

```bash
npm test           # Vitest: 38 server tests and 153 web tests (components, the store, helpers)
npm run test:e2e   # Playwright: 3 checks against the server, 3 in a real browser
npm run lint       # ESLint
npm run format     # Prettier check (format:fix rewrites)
npm run typecheck
npm run build      # production build of the web client into web/dist
```

The browser tests open Chromium windows with a simulated microphone and have them talk to each other through the real server: one holds the button, the other receives the audio, a third joins late and sees what it missed. One runs at phone size and checks the page does not move under a held talk button. They need Playwright's Chromium once per machine:

```bash
npx playwright install chromium
```

`npm run test:e2e` reuses the server and web client if they are already running, or starts them and stops them afterwards.

A husky pre-commit hook runs format, tests, lint, typecheck and the build before every commit. `npm install` sets it up.

On GitHub, [.github/workflows/ci.yml](.github/workflows/ci.yml) runs the same checks and the Playwright specs on every pull request to `main`.

Code conventions (import order, naming, where types and constants live, how tests are written) are in [.claude/CLAUDE.md](.claude/CLAUDE.md) and [.claude/rules/](.claude/rules/).

## Deploy

The server and the web client deploy separately.

**Server on Render.** [render.yaml](render.yaml) is a Render Blueprint. In Render choose New > Blueprint and pick this repository. Render installs with `npm install`, starts with `npm start`, sets `PORT` itself and checks `/health`. It asks for `ANTHROPIC_API_KEY` in its dashboard; leave it empty to run without AI summaries.

**Web client on Vercel.** [vercel.json](vercel.json) tells Vercel to run `npm run build` and serve `web/dist`. Import the repository in Vercel and set one environment variable, `VITE_WS_URL`, to the server's address exactly as Render shows it, for example `https://ongea-server.onrender.com`. (The full socket address, `wss://ongea-server.onrender.com/ws`, works too.) Create it as a plain config value, not a secret: the browser has to read it. Vercel then builds a preview for every pull request.

## Architecture

![Ongea system diagram: browsers connect by WebSocket to a gateway, which feeds a hub that owns channels and floor control; the hub sends the transcript log to a summarizer that calls the Claude API](docs/architecture-system.png)

One WebSocket per client carries JSON control messages as text frames and raw audio as binary frames. The server never mixes audio; it relays the floor holder's frames to everyone else on the channel.

The full write-up covers the message sequence for one transmission, the floor rules, the AI layer and the scaling path. See it as an image at [docs/architecture.png](docs/architecture.png), or open the page it was rendered from, [docs/architecture.html](docs/architecture.html), in a browser.

## Layout

```
shared/src/types/index.ts     wire protocol message types, used by the server and the web client
shared/src/constants/         the audio format and the protocol enums (error codes, release reasons)
server/src/index.ts           entry point: reads configuration and starts listening
server/src/createApp.ts       HTTP server (/health, /api/channels) with the gateway attached
server/src/attachGateway.ts   WebSocket transport: validation, heartbeat, backpressure
server/src/hub/Hub.ts         channels, presence, floor control, transmission log
server/src/ai/                the Claude summariser
server/src/lib/               small helpers, one function per file
server/src/types/             option and state types, including the speech-to-text interface
server/src/constants/         limits and defaults
server/__tests__/             Vitest specs, mirroring server/src
web/src/App.tsx               join screen or channel screen, from the store's state
web/src/components/           JoinScreen, ChannelScreen, TalkButton, Log, CatchUp, InviteButton
web/src/store/OngeaStore.ts   the socket and all UI state: joining, the floor, the log, reconnecting
web/src/audio/                AudioEngine (mic capture, playback, tones) and Dictation (speech-to-text)
web/src/hooks/                useOngea (the store's state in React), useSecondsLeft
web/src/lib/                  small helpers, one function per file
web/src/constants/            UI enums and limits
web/src/types/                the UI state and browser-API types
web/src/styles.css            the stylesheet
web/public/capture-worklet.js turns microphone audio into 16 kHz PCM frames
web/__tests__/                Vitest specs, mirroring web/src
e2e/                          Playwright specs: the server alone, and browsers talking through it
render.yaml                   Render deploy config for the server
vercel.json                   Vercel build config for the web client
docs/architecture.html        architecture write-up with diagrams (the source page)
docs/architecture.png         the whole write-up as an image
docs/architecture-system.png  the system diagram shown above
```

## Protocol

One WebSocket per client. Text frames are JSON control messages; binary frames are raw audio (16 kHz, mono, signed 16-bit PCM, no header). Every message is typed in [shared/src/types/index.ts](shared/src/types/index.ts).

A typical session:

| Client sends        | Server replies                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| (connects)          | `welcome` with your id, the audio format, the talk limit and what AI features are on            |
| `join`              | `joined` to you (members, who is talking, recent log); `presence` to the others                 |
| `ptt_down`          | `floor_granted` to you and `floor_taken` to the others, or `floor_denied` if someone is talking |
| binary audio frames | relayed to everyone else on the channel                                                         |
| `ptt_up`            | `floor_released` to the whole channel                                                           |
| `client_transcript` | `transcript` to the whole channel                                                               |
| `catch_up`          | a stream of `summary_delta`, then `summary_done`                                                |

## How it behaves

- **The server owns the floor.** Only the floor holder's audio is relayed. The floor comes back on button-up, on disconnect, after `MAX_TALK_MS`, or if a client sends audio faster than real time.
- **Dead connections are noticed.** The server pings every 15 seconds and drops anyone who misses a round, which also frees the floor.
- **Slow listeners lose audio, not everyone.** If a listener's socket has more than about two seconds queued, frames to that listener are dropped. `/health` counts them.
- **Transcripts come from the speaker's browser for now.** `welcome.transcription` is `"client"`, so the speaker's browser transcribes its own words with the Web Speech API and sends `client_transcript`. Chrome, Edge and Safari have that API (Chrome sends the audio to Google); in Firefox a transmission is logged as voice only. Only the speaker may transcribe a transmission, and only once. The server has a `Transcriber` interface for server-side speech-to-text, with no provider wired in yet.
- **The first word is not lost.** The browser starts capturing the moment the button goes down and holds the audio until the server grants the floor. It keeps the mic open for a moment after the button comes up, so the last word is not clipped either.
- **A dropped connection comes back on its own.** The client reconnects with a growing delay and rejoins the same channel.
- **"Missed" is per browser.** The client remembers the last transmission it saw on each channel and counts what was logged since.
- **Summaries are private and streamed.** `catch_up` sends the transcribed log to Claude (`claude-opus-5-5`) and streams the answer to the person who asked.

## Not built yet

- More themes: the client has one look so far, the basic one.
- A hosted speech-to-text provider behind `Transcriber`.
- Authentication: anyone can join any channel under any name.
- Persistence and multi-node operation: all state is in one process's memory.
