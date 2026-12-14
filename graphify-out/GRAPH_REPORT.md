# Graph Report - ongea  (2026-12-14)

## Corpus Check
- 218 files · ~57,801 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 4, .example 1)

## Summary
- 868 nodes · 2097 edges · 31 communities (26 shown, 5 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Hub and Wire Protocol
- Themes, Mesh and Component Tests
- Languages and Translation
- Web Store and Audio Engine
- Server App and Gateway
- Speech-to-Text Providers
- Join Screen and Error Codes
- Web Package and Vite Config
- CI Workflow
- Server Entry and Summarizer
- Transmission Log and Away Marker
- Initial State and Screen Enums
- TypeScript Configs
- Server Package
- App Shell and Channel Screen
- Root Dev Dependencies
- Audio Constants and Tones
- People List and Talk Mode
- Talk Button and Timer
- Catch-up Brief and State Types
- Root npm Scripts
- Render Deployment
- ESLint Config
- Shared Package
- Test Storage Mock
- Two-Browser E2E
- Playwright Setup
- Mic Capture Worklet
- Vercel Deployment
- Away Marker Props

## God Nodes (most connected - your core abstractions)
1. `Language` - 50 edges
2. `Hub` - 29 edges
3. `Theme` - 28 edges
4. `OngeaStore` - 28 edges
5. `react` - 19 edges
6. `ConnectionStatus` - 19 edges
7. `@testing-library/react` - 18 edges
8. `ErrorCode` - 16 edges
9. `ReleaseReason` - 16 edges
10. `SummaryStatus` - 16 edges

## Surprising Connections (you probably didn't know these)
- `SocketClient` --references--> `ServerMessage`  [EXTRACTED]
  server/__tests__/helpers/SocketClient.ts → shared/src/types/index.ts
- `FakeConn` --references--> `ServerMessage`  [EXTRACTED]
  server/__tests__/hub/Hub.spec.ts → shared/src/types/index.ts
- `translatorFor()` --calls--> `ClaudeTranslator`  [EXTRACTED]
  server/__tests__/ai/ClaudeTranslator.spec.ts → server/src/ai/ClaudeTranslator.ts
- `attachGateway()` --calls--> `parseClientMessage()`  [EXTRACTED]
  server/src/attachGateway.ts → server/src/lib/parseClientMessage.ts
- `attachGateway()` --calls--> `toBuffer()`  [EXTRACTED]
  server/src/attachGateway.ts → server/src/lib/toBuffer.ts

## Import Cycles
- None detected.

## Communities (31 total, 5 thin omitted)

### Community 0 - "Hub and Wire Protocol"
Cohesion: 0.05
Nodes (43): attachGateway(), BYTES_PER_MS, CHANNEL_PATTERN, HISTORY_ON_JOIN, MIN_TRANSCRIBE_MS, NAME_MAX_CHARS, SUMMARY_MAX_TRANSMISSIONS, TRANSCRIPT_MAX_CHARS (+35 more)

### Community 1 - "Themes, Mesh and Component Tests"
Cohesion: 0.06
Nodes (44): @testing-library/react, @testing-library/user-event, Mesh(), MeshProps, DASH_SPEED, MAX_PIXEL_RATIO, MESH_LOOKS, POINTER_REACH (+36 more)

### Community 2 - "Languages and Translation"
Cohesion: 0.06
Nodes (37): ClaudeTranslator, MAX_TRANSLATIONS_AT_ONCE, TRANSLATION_MAX_TOKENS, TRANSLATION_MODEL, TRANSLATION_TIMEOUT_MS, buildTranslationPrompt(), createLimiter(), CODES (+29 more)

### Community 3 - "Web Store and Audio Engine"
Cohesion: 0.06
Nodes (14): AudioEngine, Dictation, DICTATION_STOP_TIMEOUT_MS, getRecognitionCtor(), isDictationSupported(), savePreference(), OngeaStore, Recognition (+6 more)

### Community 4 - "Server App and Gateway"
Cohesion: 0.07
Nodes (18): ws, ws@^8.23.2, MAX_PAYLOAD_BYTES, createApp(), sendJson(), toBuffer(), App, AppOptions (+10 more)

### Community 5 - "Speech-to-Text Providers"
Cohesion: 0.10
Nodes (30): chooseSpeech(), DeepgramTranscriber, GeminiTranscriber, GroqTranscriber, startSpeech(), DEEPGRAM_BASE_URL, DEEPGRAM_MODEL, ERROR_DETAIL_MAX_CHARS (+22 more)

### Community 6 - "Join Screen and Error Codes"
Cohesion: 0.09
Nodes (30): ErrorCode, AI_UNAVAILABLE, BAD_MESSAGE, INVALID_JOIN, NOT_IN_CHANNEL, SUMMARY_BUSY, SUMMARY_FAILED, JoinScreen() (+22 more)

### Community 7 - "Web Package and Vite Config"
Cohesion: 0.06
Nodes (36): jsdom, react-dom, @testing-library/jest-dom, @types/react, @types/react-dom, vite, @vitejs/plugin-react, dependencies (+28 more)

### Community 8 - "CI Workflow"
Cohesion: 0.06
Nodes (35): name, runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, name (+27 more)

### Community 9 - "Server Entry and Summarizer"
Cohesion: 0.09
Nodes (18): ClaudeSummarizer, SummaryError, DEFAULT_HISTORY_LIMIT, DEFAULT_MAX_TALK_MS, DEFAULT_PORT, HEARTBEAT_MS, MAX_BUFFERED_BYTES, SUMMARY_MODEL (+10 more)

### Community 10 - "Transmission Log and Away Marker"
Cohesion: 0.12
Nodes (15): AwayMarker(), clock, Log(), LogProps, Words(), WordsProps, FOLLOW_SLACK_PX, GAP_MARGIN_PX (+7 more)

### Community 11 - "Initial State and Screen Enums"
Cohesion: 0.17
Nodes (19): ConnectionStatus, CONNECTING, ONLINE, RECONNECTING, Screen, CHANNEL, JOIN, DEFAULT_MAX_TALK_MS (+11 more)

### Community 12 - "TypeScript Configs"
Cohesion: 0.07
Nodes (25): compilerOptions, paths, types, extends, include, compilerOptions, module, moduleResolution (+17 more)

### Community 13 - "Server Package"
Cohesion: 0.09
Nodes (26): @anthropic-ai/sdk, tsx, @types/ws, dependencies, @anthropic-ai/sdk@^1.19.0, @ongea/shared@*, tsx@^4.23.15, devDependencies (+18 more)

### Community 14 - "App Shell and Channel Screen"
Cohesion: 0.17
Nodes (13): App(), ChannelScreen(), ChannelScreenProps, InviteButton(), TalkButton(), ThemeSwitch(), ThemeSwitchProps, CONNECTION_LABELS (+5 more)

### Community 15 - "Root Dev Dependencies"
Cohesion: 0.13
Nodes (19): devDependencies, concurrently@^10.1.0, @eslint/js@^10.0.1, husky@^9.1.7, prettier@^3.10.3, @types/node@^22.20.8, typescript@~6.0.3, engines (+11 more)

### Community 16 - "Audio Constants and Tones"
Cohesion: 0.18
Nodes (12): JITTER_BUFFER_SEC, LEVEL_DECAY, LEVEL_GAIN, PLAYHEAD_SLACK_SEC, TONES, WORKLET_URL, Tone, DENIED (+4 more)

### Community 17 - "People List and Talk Mode"
Cohesion: 0.17
Nodes (12): People(), PeopleProps, TalkMode, IDLE, LIVE, NO_MIC, OFFLINE, RECEIVING (+4 more)

### Community 18 - "Talk Button and Timer"
Cohesion: 0.21
Nodes (8): react, TalkButtonProps, COPIED_MS, COUNTDOWN_TICK_MS, TALK_LABELS, useSecondsLeft(), hasKeyboard(), isTyping()

### Community 19 - "Catch-up Brief and State Types"
Cohesion: 0.25
Nodes (10): Brief(), BriefProps, SummaryStatus, DONE, ERROR, IDLE, STREAMING, Floor (+2 more)

### Community 20 - "Root npm Scripts"
Cohesion: 0.15
Nodes (13): scripts, build, dev, format, format:fix, lint, prepare, start (+5 more)

### Community 21 - "Render Deployment"
Cohesion: 0.17
Nodes (11): key, sync, services, buildCommand, envVars, healthCheckPath, name, plan (+3 more)

### Community 22 - "ESLint Config"
Cohesion: 0.20
Nodes (9): config, eslint@^10.17.0, eslint-config-prettier@^10.2.0, eslint-plugin-react-hooks@^7.1.1, typescript-eslint@^8.75.0, eslint, eslint-config-prettier, eslint-plugin-react-hooks (+1 more)

### Community 23 - "Shared Package"
Cohesion: 0.25
Nodes (7): exports, ./constants/*, ./types, name, private, type, version

### Community 25 - "Two-Browser E2E"
Cohesion: 0.47
Nodes (4): holdTalkButton(), pageErrors, peakLevel(), talkButton()

### Community 28 - "Vercel Deployment"
Cohesion: 0.50
Nodes (3): buildCommand, framework, outputDirectory

## Knowledge Gaps
- **57 isolated node(s):** `GROQ`, `DEEPGRAM`, `GEMINI`, `BAD_MESSAGE`, `INVALID_JOIN` (+52 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 266 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Language` connect `Languages and Translation` to `Hub and Wire Protocol`, `Themes, Mesh and Component Tests`, `Web Store and Audio Engine`, `Server App and Gateway`, `Speech-to-Text Providers`, `Join Screen and Error Codes`, `Transmission Log and Away Marker`, `Initial State and Screen Enums`, `Catch-up Brief and State Types`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **What connects `GROQ`, `DEEPGRAM`, `GEMINI` to the rest of the system?**
  _57 weakly-connected nodes found - possible missing edges._
- **Should `Hub and Wire Protocol` be split into smaller, more focused modules?**
  _Cohesion score 0.051096491228070175 - nodes in this community are weakly interconnected._
- **Why does `@anthropic-ai/sdk` connect `Server Package` to `Server Entry and Summarizer`, `Languages and Translation`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `Themes, Mesh and Component Tests` be split into smaller, more focused modules?**
  _Cohesion score 0.06199285946121389 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Talk Button and Timer` to `Themes, Mesh and Component Tests`, `Languages and Translation`, `Join Screen and Error Codes`, `Web Package and Vite Config`, `Transmission Log and Away Marker`, `App Shell and Channel Screen`, `People List and Talk Mode`, `Catch-up Brief and State Types`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `Languages and Translation` be split into smaller, more focused modules?**
  _Cohesion score 0.05625 - nodes in this community are weakly interconnected._