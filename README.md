# Ongea

A push-to-talk voice channel: join a channel, hold a button, and everyone else on the channel hears you. One person talks at a time. Each transmission is logged with a transcript, so the channel has a memory that an LLM can summarise for people who missed it.

This repository holds the server so far. The browser client is the next step.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev        # server on :8080, restarts on change
```

To check that it is up:

```bash
curl http://localhost:8080/health
curl http://localhost:8080/api/channels
```

Clients connect by WebSocket at `ws://localhost:8080/ws`.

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
npm test           # Vitest: 38 server tests (floor control, relay, transcripts, summaries, a real-socket run)
npm run test:e2e   # Playwright: 3 checks against the running server
npm run lint       # ESLint
npm run format     # Prettier check (format:fix rewrites)
npm run typecheck
```

`npm run test:e2e` reuses a server that is already running, or starts one and stops it afterwards.

A husky pre-commit hook runs format, tests, lint and typecheck before every commit. `npm install` sets it up.

On GitHub, [.github/workflows/ci.yml](.github/workflows/ci.yml) runs the same checks and the Playwright specs on every pull request to `main`.

Code conventions (import order, naming, where types and constants live, how tests are written) are in [.claude/CLAUDE.md](.claude/CLAUDE.md) and [.claude/rules/](.claude/rules/).

## Deploy

[render.yaml](render.yaml) is a Render Blueprint for the server. In Render choose New > Blueprint and pick this repository. Render installs with `npm install`, starts with `npm start`, sets `PORT` itself and checks `/health`. It asks for `ANTHROPIC_API_KEY` in its dashboard; leave it empty to run without AI summaries.

## Architecture

![Ongea system diagram: clients connect by WebSocket to a gateway, which feeds a hub that owns channels and floor control; the hub sends the transcript log to a summarizer that calls the Claude API](docs/architecture-system.png)

One WebSocket per client carries JSON control messages as text frames and raw audio as binary frames. The server never mixes audio; it relays the floor holder's frames to everyone else on the channel.

The full write-up covers the message sequence for one transmission, the floor rules, the AI layer and the scaling path. See it as an image at [docs/architecture.png](docs/architecture.png), or open the page it was rendered from, [docs/architecture.html](docs/architecture.html), in a browser.

## Layout

```
shared/src/types/index.ts     wire protocol message types, used by the server (and later the web client)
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
e2e/                          Playwright specs
render.yaml                   Render deploy config for the server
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
- **Transcripts come from the speaker's client for now.** `welcome.transcription` is `"client"`, so the speaker's client is expected to transcribe its own words and send `client_transcript`. Only the speaker may transcribe a transmission, and only once. The server has a `Transcriber` interface for server-side speech-to-text, with no provider wired in yet.
- **Summaries are private and streamed.** `catch_up` sends the transcribed log to Claude (`claude-opus-5-5`) and streams the answer to the person who asked.

## Not built yet

- The web client: join screen, talk button, audio capture and playback, log, catch-up panel.
- A hosted speech-to-text provider behind `Transcriber`.
- Authentication: anyone can join any channel under any name.
- Persistence and multi-node operation: all state is in one process's memory.
