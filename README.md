# Ongea

A push-to-talk voice channel in the browser. Join a channel, hold a button, and everyone else on the channel hears you. One person talks at a time.

The idea I explored: **a radio channel with a memory.** Radio is live and gone the moment it is spoken. Here every transmission is logged with a transcript, so someone who joins late can ask an LLM to brief them on what they missed, leading with anything urgent or addressed to them.

I chose the full-stack option: a working server and web client, plus a design for the parts I did not build.

## Run it

Needs Node 22.

```bash
npm install
npm run dev        # server on :8080, web app on http://localhost:5173
```

Open http://localhost:5173 in two browser windows, join the same channel under two names, and hold the button (or the space bar) in one. Use headphones if both windows are on one machine. The browser asks for the microphone when you join; without it you can still listen.

AI briefs need an Anthropic API key. Copy `.env.example` to `.env`, set `ANTHROPIC_API_KEY`, and restart. Without a key everything else works and the panel says summaries are off.

The other settings are optional too:

| Variable            | Default | Meaning                                                            |
| ------------------- | ------- | ------------------------------------------------------------------ |
| `PORT`              | `8080`  | HTTP and WebSocket port                                            |
| `MAX_TALK_MS`       | `30000` | Longest single transmission before the server takes the floor back |
| `HISTORY_LIMIT`     | `200`   | Transmissions kept per channel                                     |
| `ANTHROPIC_API_KEY` | unset   | Turns on AI briefs (`ant auth login` works too)                    |

## What is built and what is designed

| Part                                               | Status                               |
| -------------------------------------------------- | ------------------------------------ |
| Channels, presence, floor control, audio relay     | Built, tested                        |
| Web client: talk button, playback, log, reconnect  | Built, tested in Chromium            |
| Transcripts from the speaker's browser             | Built                                |
| AI catch-up brief (Claude, streamed)               | Built; see [Known gaps](#known-gaps) |
| Hosted speech-to-text on the server                | Interface only                       |
| Multi-node operation, SFU media, persistence, auth | Designed below, not built            |

## Architecture

![Ongea system diagram: browsers connect by WebSocket to a gateway, which feeds a hub that owns channels and floor control; the hub sends the transcript log to a summarizer that calls the Claude API](docs/architecture-system.png)

One WebSocket per client carries JSON control messages as text frames and raw audio as binary frames (16 kHz, mono, signed 16-bit PCM, no header). The server never mixes audio; it relays the floor holder's frames to everyone else on the channel.

The same write-up with the message sequence and scaling diagrams is at [docs/architecture.png](docs/architecture.png), rendered from [docs/architecture.html](docs/architecture.html).

```
shared/src/types/index.ts     wire protocol message types, imported by both sides
shared/src/constants/         the audio format and the protocol enums (error codes, release reasons)
server/src/hub/Hub.ts         channels, presence, floor control, transmission log
server/src/attachGateway.ts   WebSocket transport: validation, heartbeat, backpressure
server/src/createApp.ts       HTTP server (/health, /api/channels) with the gateway attached
server/src/ai/                the Claude summariser
server/src/types/             option and state types, including the speech-to-text interface
web/src/store/OngeaStore.ts   client state: socket, reconnect, talk phases, missed count
web/src/audio/                mic capture (AudioWorklet), jitter-buffered playback, browser speech-to-text
web/src/components/           join screen, talk button, log, catch-up panel
web/src/lib/, server/src/lib/ small helpers, one function per file
server/__tests__/, web/__tests__/  Vitest specs, mirroring the source
e2e/                          Playwright specs: the server alone, and browsers talking through it
render.yaml, vercel.json      deploy config for the server and the web client
```

Every message is typed in [shared/src/types/index.ts](shared/src/types/index.ts). One session, end to end:

| Client sends        | Server replies                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| (connects)          | `welcome` with your id, the audio format, the talk limit and what AI features are on               |
| `join`              | `joined` to you (members, who is talking, recent log); `presence` to the others                    |
| `ptt_down`          | `floor_granted` to the speaker, `floor_taken` to the rest, or `floor_denied` if someone is talking |
| binary audio frames | relayed to everyone else on the channel                                                            |
| `ptt_up`            | `floor_released` to the whole channel                                                              |
| `client_transcript` | `transcript` to the whole channel                                                                  |
| `catch_up`          | a stream of `summary_delta`, then `summary_done`, to the requester only                            |

## Decisions

**WebSocket relay instead of WebRTC.** WebRTC is the right transport for voice at scale, but it needs signalling, NAT traversal and a media server before the first word is heard. A WebSocket relay gave me working audio early and left time for floor control and the AI feature. It also puts the audio on the server, where it can be transcribed. The cost is TCP: a lost packet stalls everything behind it.

**Raw 16 kHz PCM instead of Opus.** Every PCM frame is independently playable and is the format speech-to-text services accept, so there is no codec state to manage. The cost is bandwidth: 256 kbps per listener against roughly 24 kbps for Opus. Fine for a demo, the first thing to change at scale.

**The server owns the floor.** Clients ask; the server grants or refuses, and relays audio only from the holder. A client cannot talk over someone by ignoring the rules. The floor returns on release, on disconnect, after 30 seconds, or if a client sends audio faster than real time, so no failure on one device can jam a channel.

**Late audio is dropped, not queued.** If a listener's socket has about two seconds queued, the server stops sending that listener frames until it drains. One slow phone loses a little audio; nobody else is affected. `/health` counts the dropped frames.

**Push-to-talk makes transcription simple.** Each button release is one complete utterance, so transcription needs no streaming and no silence detection: one clip in, one transcript out.

**Transcripts come from the speaker's browser for now.** The Web Speech API is free and needs no key, so anyone can run the demo. The costs: it works in Chrome, Edge and Safari but not Firefox, and Chrome sends the audio to Google. Only the speaker may transcribe a transmission, and only once. The server has a `Transcriber` interface ready for a hosted provider.

**State lives in memory, behind one class.** `Hub` holds all channel state and has no socket code, which is why it is easy to unit-test and why the scaling plan is mostly about replacing what is inside it. The web client follows the same shape: `OngeaStore` owns the socket and all state, and the components only render it.

**One protocol definition for both sides.** `shared/` holds the message types and the protocol enums, so the server and client cannot drift apart without a type error.

**Small touches that matter on a radio.** The client starts capturing at button-down and holds the audio until the floor is granted, so the first word is not lost, and keeps the mic open 150 ms after release so the last one is not clipped.

## The LLM part

**Catch me up.** The client remembers the last transmission you saw on each channel. Join late, or come back, and you see "N missed" and a button. The server sends the transcribed log since that point to Claude (`claude-opus-5-5`) and streams a short brief back to you alone.

The prompt is written for the situation:

- Transcripts come from speech recognition, so the model is told to read for intent and to say when a name, number or place looks garbled instead of guessing.
- The reader is about to key the mic, so the brief leads with what is urgent or addressed to them and stays to a few lines.
- The transcript is other people's speech, so the model is told to treat it as material to summarise and never as instructions.

**Where I would take it next:**

- **An AI radio operator.** A channel member you address by callsign ("Base, what did Sam say about the gate?"). It answers on the channel and waits for the floor like everyone else.
- **A structured log.** Turn chatter into action items, locations and urgency flags for teams that run on radios: events, security, construction.
- **Live translation** between speakers of different languages, since every transmission already passes through text.

## Scaling plan

What breaks first, in order, and what I would do about each.

**1. Bandwidth.** A channel with 1,000 listeners costs 256 Mbps while someone talks. Switching to Opus brings that to about 24 Mbps. This is a codec change on the client and nothing else.

**2. One process.** All state is in one Node process, so one machine is the ceiling and a restart loses everything. Run many gateway nodes behind a load balancer and move shared state out:

- **Floor:** a Redis lease per channel (`SET NX PX`, renewed while talking), so two nodes can never both grant it and a crashed node's floor expires on its own.
- **Fan-out:** one pub/sub subject per channel (Redis or NATS), so a speaker on one node reaches listeners on the others.
- **Presence:** Redis keys with expiry, refreshed by heartbeats.

**3. Media over TCP.** Move audio to WebRTC through an SFU such as LiveKit or mediasoup, and keep WebSockets for signalling and floor control. The floor decides who may publish. Push-to-talk is one publisher and many subscribers, which is the cheap case for an SFU.

**4. Memory-only log.** Postgres for transmissions and transcripts, object storage for audio clips, which also makes replay possible.

**5. AI work in the request path.** Speech-to-text and LLM calls move to workers fed by a queue, with per-channel rate limits and a cheaper model for per-transmission work.

**6. Identity.** Short-lived tokens checked when the socket opens, and channel membership rules. Today anyone can join any channel under any name.

```mermaid
flowchart LR
  C["Clients"] -->|control| LB["Load balancer"] --> GW["Gateway nodes"]
  GW <--> R[("Redis: floor lease, presence, pub/sub")]
  C <-->|"audio: WebRTC, Opus"| SFU["SFU"]
  GW -->|"who may publish"| SFU
  SFU -->|"audio tap"| W["AI workers: speech-to-text, LLM"]
  W --> DB[("Postgres + object storage")]
```

| Concern  | Today                        | At scale                                    |
| -------- | ---------------------------- | ------------------------------------------- |
| Servers  | One process                  | Gateway nodes behind a sticky load balancer |
| Floor    | In memory                    | Redis lease, renewed while talking          |
| Fan-out  | Direct relay                 | Pub/sub subject per channel                 |
| Audio    | PCM over WebSocket, 256 kbps | Opus through an SFU, about 24 kbps          |
| Log      | In memory, 200 per channel   | Postgres and object storage                 |
| Identity | Any name, any channel        | Token checked at connect                    |

Beyond that: regional media servers close to users, and metrics on the numbers that describe a radio's health (time from button-down to floor grant, dropped frames per listener, reconnect rate).

## Robustness

- The server pings every 15 seconds and drops anyone who misses a round, which also frees the floor.
- The client reconnects with backoff (0.5 s up to 8 s, with jitter) and rejoins its channel.
- Malformed messages get an error and the connection survives. Frames over 64 KB close it.
- A failing transcriber or a failed model call never affects the voice path.
- A blocked microphone falls back to listen-only.
- On a phone, new log entries scroll the log, not the page, so the talk button stays under the thumb holding it.

## Testing

```bash
npm test           # Vitest: 38 server tests and 165 web tests
npm run test:e2e   # Playwright: 3 checks against the server, 3 in a real browser
npm run lint       # ESLint
npm run format     # Prettier check (format:fix rewrites)
npm run typecheck
npm run build      # production build of the web client into web/dist
```

- **Server tests:** floor rules, relay, the talk limit, disconnects, backpressure, transcripts, summaries with a stand-in model, and a run over real sockets.
- **Web tests:** every component, hook and helper, and the store against a stand-in socket: joining, the talk phases, the held-back first audio, reconnecting, the missed count.
- **Browser tests** ([e2e/two-browsers.spec.ts](e2e/two-browsers.spec.ts), [e2e/phone.spec.ts](e2e/phone.spec.ts)): Chromium windows with a simulated microphone join, talk, get the busy refusal, release, log, use the space bar, arrive late and see a missed count, and leave. One runs at phone size and checks the page does not move under a held talk button.

The browser tests need Playwright's Chromium once per machine (`npx playwright install chromium`). `npm run test:e2e` reuses the server and web client if they are already running, or starts them and stops them afterwards.

A husky pre-commit hook runs format, tests, lint, typecheck and the build before every commit. On GitHub, [.github/workflows/ci.yml](.github/workflows/ci.yml) runs the same checks and the Playwright specs on every pull request to `main`.

Code conventions (import order, naming, where types and constants live, how tests are written) are in [.claude/CLAUDE.md](.claude/CLAUDE.md) and [.claude/rules/](.claude/rules/).

## Deploy

The server and the web client deploy separately.

**Server on Render.** [render.yaml](render.yaml) is a Render Blueprint. In Render choose New > Blueprint and pick this repository. Render installs with `npm install`, starts with `npm start`, sets `PORT` itself and checks `/health`. It asks for `ANTHROPIC_API_KEY` in its dashboard; leave it empty to run without AI briefs.

**Web client on Vercel.** [vercel.json](vercel.json) tells Vercel to run `npm run build` and serve `web/dist`. Import the repository in Vercel and set one environment variable, `VITE_WS_URL`, to the server's address exactly as Render shows it, for example `https://ongea-server.onrender.com`. (The full socket address, `wss://ongea-server.onrender.com/ws`, works too.) Create it as a plain config value, not a secret: the browser has to read it. Vercel then builds a preview for every pull request.

## Known gaps

- The Claude call is covered by automated tests with a stand-in model only. The test suite never calls the live API.
- The browser tests run in desktop Chromium with a simulated microphone, plus one check at phone size. Real phones and other browsers are not covered.
- No authentication, no persistence, and the server does not serve the built web app: in development Vite proxies to it, and deployed they run on separate hosts.
- One visual theme.

## How I worked

<!-- TODO before submitting: add how the five hours were split, and adjust the paragraph below so it matches how you worked. -->

I built this in a pairing session with Claude Code, Anthropic's coding agent. It did the background research, wrote the code and tests, and ran the browser checks; I set the scope and made the product decisions.
