# Ongea Sasa

A push-to-talk voice channel in the browser. Join a channel, hold a button, and everyone else on the channel hears you. One person talks at a time. _Ongea sasa_ is Swahili for "talk now".

**Try it:** https://ongea-sasa.vercel.app (the server is on a free plan, so the first connection after a quiet spell can take up to a minute)

The idea I explored: **a radio channel with a memory.** Radio is live and gone the moment it is spoken. Here every transmission is logged with a transcript, so someone who joins late can ask an LLM to brief them on what they missed, leading with anything urgent or addressed to them. And because every transmission passes through text, each person can read the channel in their own language.

I chose the full-stack option: a working server and web client, plus a design for the parts I did not build.

The screen is built around the one thing the app does. The talk button sits in the middle, the people on the channel sit above it, and the conversation reads like a chat with the catch-up button placed at the point where you stopped listening. It comes in four themes (dark, light, 90s desktop, and the plain original), switched from the header and remembered per browser. Outside the 90s theme, buttons fill with ink from wherever the pointer comes in, and the label inverts as the ink passes.

The button stays put however many people join. Up to three others get a large circle each; four or more become one compact row on a phone (two on a wide screen) that ends in "+N", with the full list one tap away. Whoever is talking is never hidden behind "+N": they take the last place in the row while they talk.

## Run it

Needs Node 22.

```bash
npm install
npm run dev        # server on :8080, web app on http://localhost:5173
```

Open http://localhost:5173 in two browser windows, join the same channel under two names, and hold the button (or the space bar) in one. Use headphones if both windows are on one machine. The browser asks for the microphone when you join; without it you can still listen.

Two optional keys go in `.env` (copy `.env.example`), followed by a restart:

- `ANTHROPIC_API_KEY` turns on AI briefs and the "Read in" language menu. Without it the conversation says AI briefs are off and transcripts show as spoken.
- `GEMINI_API_KEY` (or `GROQ_API_KEY`, or `DEEPGRAM_API_KEY`) moves speech-to-text to the server, so every device gets a transcript. Without any of them, each speaker's browser transcribes its own speech, which works in desktop Chrome, Edge and Safari only.

Talking and listening work with neither. The startup log line says what is on.

The other settings are optional too:

| Variable            | Default | Meaning                                                            |
| ------------------- | ------- | ------------------------------------------------------------------ |
| `PORT`              | `8080`  | HTTP and WebSocket port                                            |
| `MAX_TALK_MS`       | `30000` | Longest single transmission before the server takes the floor back |
| `HISTORY_LIMIT`     | `200`   | Transmissions kept per channel                                     |
| `ANTHROPIC_API_KEY` | unset   | Turns on AI briefs and translation (`ant auth login` works too)    |
| `GEMINI_API_KEY`    | unset   | Speech-to-text on the server through Gemini Transcribe             |
| `GROQ_API_KEY`      | unset   | The same through Groq's Whisper. Wins if several keys are set      |
| `DEEPGRAM_API_KEY`  | unset   | The same through Deepgram. Second choice if several keys are set   |

Each speech-to-text provider also takes an optional language hint (`GEMINI_LANGUAGE`, `GROQ_LANGUAGE`, `DEEPGRAM_LANGUAGE`); `.env.example` says what each accepts.

## What is built and what is designed

| Part                                                                           | Status                                                |
| ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Channels, presence, floor control, audio relay                                 | Built, tested                                         |
| Web client: talk button, playback, conversation, reconnect, four themes        | Built, tested in Chromium                             |
| Speech-to-text on the server (Gemini Transcribe, Groq Whisper or Deepgram)     | Built; see [Known gaps](#known-gaps)                  |
| Transcripts from the speaker's browser                                         | Built, the fallback when no speech-to-text key is set |
| AI catch-up brief (Claude, streamed)                                           | Built; see [Known gaps](#known-gaps)                  |
| Reading language: transcripts and briefs translated for each listener (Claude) | Built; see [Known gaps](#known-gaps)                  |
| Saving the conversation, with its brief, as a PDF or a text file               | Built, tested in Chromium                             |
| Multi-node operation, SFU media, persistence, auth                             | Designed below, not built                             |

## Architecture

![Ongea Sasa system diagram: browsers connect by WebSocket to a gateway, which feeds a hub that owns channels and floor control; the hub sends the transcript log to a summarizer and each transcript to a translator, both of which call the Claude API, and each finished clip to a transcriber that calls a speech-to-text provider](docs/architecture-system.png)

One WebSocket per client carries JSON control messages as text frames and raw audio as binary frames (16 kHz, mono, signed 16-bit PCM, no header). The server never mixes audio; it relays the floor holder's frames to everyone else on the channel.

The same write-up with the message sequence and scaling diagrams is at [docs/architecture.png](docs/architecture.png), rendered from [docs/architecture.html](docs/architecture.html).

```
shared/src/types/index.ts     wire protocol message types, imported by both sides
shared/src/constants/         the audio format, the protocol enums (error codes, release reasons) and the languages
server/src/hub/Hub.ts         channels, presence, floor control, transmission log
server/src/attachGateway.ts   WebSocket transport: validation, heartbeat, backpressure
server/src/createApp.ts       HTTP server (/health, /api/channels) with the gateway attached
server/src/ai/                the Claude summariser and translator; speech-to-text (Gemini, Groq, Deepgram)
server/src/types/             option and state types, including the interfaces the AI providers sit behind
web/src/store/OngeaStore.ts   client state: socket, reconnect, talk phases, missed count, reading language, theme
web/src/audio/                mic capture (AudioWorklet), jitter-buffered playback, browser speech-to-text
web/src/components/           join screen, talk side, people row and list, conversation, catch-up marker, reading-language menu, theme switch, background net
web/src/constants/themes.ts   the four themes and the default; web/src/styles.css holds each one's colours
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
| `set_language`      | a `translation` for each transcript in the log, and for each new one, to that listener only        |

## Decisions

**WebSocket relay instead of WebRTC.** WebRTC is the right transport for voice at scale, but it needs signalling, NAT traversal and a media server before the first word is heard. A WebSocket relay gave me working audio early and left time for floor control and the AI feature. It also puts the audio on the server, where it can be transcribed. The cost is TCP: a lost packet stalls everything behind it.

**Raw 16 kHz PCM instead of Opus.** Every PCM frame is independently playable and is the format speech-to-text services accept, so there is no codec state to manage. The cost is bandwidth: 256 kbps per listener against roughly 24 kbps for Opus. Fine for a demo, the first thing to change at scale.

**The server owns the floor.** Clients ask; the server grants or refuses, and relays audio only from the holder. A client cannot talk over someone by ignoring the rules. The floor returns on release, on disconnect, after 30 seconds, or if a client sends audio faster than real time, so no failure on one device can jam a channel.

**Late audio is dropped, not queued.** If a listener's socket has about two seconds queued, the server stops sending that listener frames until it drains. One slow phone loses a little audio; nobody else is affected. `/health` counts the dropped frames.

**Push-to-talk makes transcription simple.** Each button release is one complete utterance, so transcription needs no streaming and no silence detection: one clip in, one transcript out.

**The server transcribes, and the browser is the fallback.** The first version had each speaker's browser transcribe its own speech with the Web Speech API: free, no key. Testing on a phone showed the flaw. Android gave no transcript, so that person's words were missing from the log and invisible to the AI brief. A log is only worth summarising if everyone is in it, so the server now sends each finished clip to a speech-to-text provider and broadcasts the text. The server already had the audio, which is what the relay design bought. Three providers sit behind one small interface, Google's Gemini Transcribe, Groq's hosted Whisper and Deepgram, chosen by whichever key is set. The second and third were each added in a few minutes when a provider's sign-up turned out to be unavailable from where I was working, which is the argument for the interface. The costs: another provider and key, a fraction of a cent per minute of speech, and the audio leaves the server for a third party. Without a key the server tells clients to use the browser path, so the demo still runs with no accounts at all. On that path only the speaker may transcribe a transmission, and only once.

**A bad key is found at startup, not mid-conversation.** The server sends one second of silence through the configured provider before it starts listening. If that fails it logs why and falls back to browser transcripts, instead of promising ones that never arrive.

**State lives in memory, behind one class.** `Hub` holds all channel state and has no socket code, which is why it is easy to unit-test and why the scaling plan is mostly about replacing what is inside it. The web client follows the same shape: `OngeaStore` owns the socket and all state, and the components only render it.

**One protocol definition for both sides.** `shared/` holds the message types and the protocol enums, so the server and client cannot drift apart without a type error.

**Small touches that matter on a radio.** The client starts capturing at button-down and holds the audio until the floor is granted, so the first word is not lost, and keeps the mic open 150 ms after release so the last one is not clipped.

## The LLM part

**Catch me up.** The client remembers the last transmission you saw on each channel. Join late, or come back, and you see "N missed" and a button. The server sends the transcribed log since that point to Claude (`claude-opus-5-5`) and streams a short brief back to you alone.

The prompt is written for the situation:

- Transcripts come from speech recognition, so the model is told to read for intent and to say when a name, number or place looks garbled instead of guessing.
- The reader is about to key the mic, so the brief leads with what is urgent or addressed to them and stays to a few lines.
- The transcript is other people's speech, so the model is told to treat it as material to summarise and never as instructions.

**Read in your language.** The log has a "Read in" menu. Left on "As spoken", transcripts show exactly as transcribed. Pick a language, Danish say, and every transcript on the channel is shown to you in Danish, and so is the brief. The choice is yours alone and is remembered on your device; the person next to you can read the same channel in Swahili.

- The original always arrives first and the translation replaces it a moment later, so translation can never delay or lose a message. "Show original" under a translated entry puts the spoken words back.
- Each transmission is translated once per language, however many people read that language, and the result is kept with the log, so late joiners and a changed setting reuse it.
- Translation runs on the small, fast model (`claude-haiku-5-5`) because it happens on every transmission. The brief, which is rare and has to judge what matters, keeps the large one.
- The language is one of a fixed list of 17 that the server checks, so the setting cannot be used to slip text into the prompt. As with the brief, the model is told the transcript is speech to translate, never instructions.

**Where I would take it next:**

- **An AI radio operator.** A channel member you address by callsign ("Base, what did Sam say about the gate?"). It answers on the channel and waits for the floor like everyone else.
- **A structured log.** Turn chatter into action items, locations and urgency flags for teams that run on radios: events, security, construction.
- **Spoken translation.** Transcripts are already translated per listener; the next step is to speak the translation, so a listener hears the channel in their language as well as reading it.

## Scaling plan

What breaks first, in order, and what I would do about each.

**1. Bandwidth.** A channel with 1,000 listeners costs 256 Mbps while someone talks. Switching to Opus brings that to about 24 Mbps. This is a codec change on the client and nothing else.

**2. One process.** All state is in one Node process, so one machine is the ceiling and a restart loses everything. Run many gateway nodes behind a load balancer and move shared state out:

- **Floor:** a Redis lease per channel (`SET NX PX`, renewed while talking), so two nodes can never both grant it and a crashed node's floor expires on its own.
- **Fan-out:** one pub/sub subject per channel (Redis or NATS), so a speaker on one node reaches listeners on the others.
- **Presence:** Redis keys with expiry, refreshed by heartbeats.

**3. Media over TCP.** Move audio to WebRTC through an SFU such as LiveKit or mediasoup, and keep WebSockets for signalling and floor control. The floor decides who may publish. Push-to-talk is one publisher and many subscribers, which is the cheap case for an SFU.

**4. Memory-only log.** Postgres for transmissions and transcripts, object storage for audio clips, which also makes replay possible.

**5. AI work in the request path.** Speech-to-text and LLM calls move to workers fed by a queue, with per-channel rate limits. Per-transmission work already uses the cheaper model.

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
- A failing transcriber, a failed translation or a failed model call never affects the voice path. A transcript that cannot be translated stays as spoken.
- A blocked microphone falls back to listen-only.
- On a phone, new log entries scroll the log, not the page, so the talk button stays under the thumb holding it.

## Testing

```bash
npm test           # Vitest: 101 server tests and 387 web tests
npm run test:e2e   # Playwright: 3 checks against the server, 8 in a real browser
npm run crowd -- ops 10   # 10 mock listeners join channel "ops" and take turns talking, to see a crowd
npm run lint       # ESLint
npm run format     # Prettier check (format:fix rewrites)
npm run typecheck
npm run build      # production build of the web client into web/dist
```

- **Server tests:** floor rules, relay, the talk limit, disconnects, backpressure, transcripts, the Gemini, Groq and Deepgram clients and the Claude translator against a local stand-in, summaries and translations with stand-in models, and runs over real sockets: one carries a clip all the way to a stand-in provider and the transcript back, another a reading language and the translations it brings.
- **Web tests:** every component, hook and helper, and the store against a stand-in socket: joining, the talk phases, the held-back first audio, reconnecting, the missed count, the reading language, the theme. The background net is drawn onto a stand-in canvas.
- **Browser tests** ([e2e/two-browsers.spec.ts](e2e/two-browsers.spec.ts), [e2e/phone.spec.ts](e2e/phone.spec.ts), [e2e/crowd.spec.ts](e2e/crowd.spec.ts)): Chromium windows with a simulated microphone join, talk, get the busy refusal, release, log, use the space bar, arrive late and see the catch-up marker, and leave. One switches through the four themes and checks the choice is remembered. One runs at phone size and checks the page does not move under a held talk button. The crowd spec fills a channel with mock listeners and checks that the talk button does not move as they join, that the row ends in "+N" without hiding whoever is talking, and that the full list opens, closes and keeps the space bar to itself.

The browser tests need Playwright's Chromium once per machine (`npx playwright install chromium`). `npm run test:e2e` reuses the server and web client if they are already running, or starts them and stops them afterwards.

A husky pre-commit hook runs format, tests, lint, typecheck and the build before every commit. On GitHub, [.github/workflows/ci.yml](.github/workflows/ci.yml) runs the same checks and the Playwright specs on every pull request to `main`.

Code conventions (import order, naming, where types and constants live, how tests are written) are in [.claude/CLAUDE.md](.claude/CLAUDE.md) and [.claude/rules/](.claude/rules/).

## Deploy

The server and the web client deploy separately.

**Server on Render.** [render.yaml](render.yaml) is a Render Blueprint. In Render choose New > Blueprint and pick this repository. Render installs with `npm install`, starts with `npm start`, sets `PORT` itself and checks `/health`. It asks for `ANTHROPIC_API_KEY` in its dashboard; leave it empty to run without AI briefs and translation. For server speech-to-text, add `GEMINI_API_KEY`, `GROQ_API_KEY` or `DEEPGRAM_API_KEY` under the service's Environment tab.

**Web client on Vercel.** [vercel.json](vercel.json) tells Vercel to run `npm run build` and serve `web/dist`. Import the repository in Vercel and set one environment variable, `VITE_WS_URL`, to the server's address exactly as Render shows it, for example `https://ongea-server.onrender.com`. (The full socket address, `wss://ongea-server.onrender.com/ws`, works too.) Create it as a plain config value, not a secret: the browser has to read it. Vercel then builds a preview for every pull request.

## Known gaps

- The Claude calls (the brief and the translation) are covered by automated tests with stand-ins only; the test suite never calls the live API. Both have been tried by hand against the live API on a local server, with typed English, Swahili and Danish transcripts read in Danish and Swahili. Neither has been tried on the deployed server.
- Translation costs one model call per transmission per language being read, including when the speech is already in that language, and nothing limits how many a channel can cause. A real product needs a rate limit and a language check before the call.
- The reading-language menu has no browser test: whether it appears depends on the server having Anthropic credentials, which the test run does not assume.
- The speech-to-text calls are covered by automated tests with a local stand-in only. Gemini has been checked by hand on the deployed server with synthesised English speech; Groq and Deepgram have not been run against their live services.
- Gemini's free tier allows 300 transcriptions a day and 30 a minute, and Google may use free-tier audio to improve its products. Enough for a demo; real use needs the paid tier.
- Whisper can invent a short phrase for a clip that holds only noise. Clips under 300 ms are skipped; a loudness check before transcribing would be the next step.
- Users are not told that their speech is sent to a transcription provider and to Claude. A real product needs that notice.
- The browser tests run in desktop Chromium with a simulated microphone, plus one check at phone size. Real phones and other browsers are not covered.
- The four themes have been looked at in desktop Chromium and at phone size only. No automated check compares how they look.
- The crowd layout is tested in Chromium at phone and desktop sizes with up to 40 mock listeners, and was looked at with 25 in each theme. It has not been tried on a real phone with a real crowd.
- No authentication, no persistence, and the server does not serve the built web app: in development Vite proxies to it, and deployed they run on separate hosts.

## How I worked

I built this in a pairing session with Claude Code, Anthropic's coding agent. It did the background research, wrote the code and tests, and ran the browser checks; I set the scope, made the product decisions, and reviewed, committed and merged each step myself.

The five hours went roughly like this:

| Time    | What                                                                                 |
| ------- | ------------------------------------------------------------------------------------ |
| ~2 h    | Scope and research: what push-to-talk needs, one talker at a time, the wire protocol |
| ~45 min | The server: channels, presence, floor control, audio relay, the transmission log     |
| ~1 h    | The web client: microphone capture, playback, the talk button, the log               |
| ~30 min | The LLM part: a transcript of each transmission and the catch-up brief               |
| ~45 min | The two-browser test, this write-up and the deploy                                   |

After the five hours I kept going, because I wanted it in a state I would be happy to maintain. First the things the first version showed it needed: transcription on the server so every device gets a transcript, the reading language, the four themes, and a fix for the page jumping on phones. Then a second pass over the whole codebase: stricter conventions, the tests moved to Vitest, linting and a pre-commit hook, CI with required checks on `main`, and the layout for a crowded channel. That is why the commit history reads as a clean sequence of finished steps.
