---
paths:
  - '**/__tests__/**'
  - '**/*.spec.*'
  - 'e2e/**'
---

# Testing

## Current State

- **Server unit & integration tests**: Vitest — 23 spec files, 101 passing tests, in `server/__tests__/`
- **Web unit & component tests**: Vitest + jsdom + `@testing-library/react` — 52 spec files, 387 passing tests, in `web/__tests__/`
- **E2E tests**: Playwright in `e2e/` — 3 specs against the server (no browser) and 8 in Chromium against the web client
- **Test runner**: Vitest (NOT Jest, NOT `node:test` — do not use `jest.fn()`, `node:assert`, etc.)
- **Commands**: `npm test` (both workspaces), `npm run test:watch -w @ongea/web` (or `-w @ongea/server`), `npm run test:e2e`

## Test File Location & Naming

- Unit and component tests live in the workspace's `__tests__/` folder — mirror the source path
  - `server/src/hub/Hub.ts` → `server/__tests__/hub/Hub.spec.ts`
  - `server/src/lib/parseClientMessage.ts` → `server/__tests__/lib/parseClientMessage.spec.ts`
  - `web/src/components/TalkButton.tsx` → `web/__tests__/components/TalkButton.spec.tsx`
- Integration specs live in `__tests__/integration/`
- E2E specs live in `e2e/` at the repo root
- Use `.spec.ts` / `.spec.tsx` extensions (not `.test.`)

## Unit Test Pattern

Import the test functions explicitly, then the module under test through the `@/` alias:

```typescript
import { describe, expect, test } from 'vitest'

import { parseClientMessage } from '@/lib/parseClientMessage'

describe('parseClientMessage', () => {
  test('returns null for text that is not a JSON object', () => {
    expect(parseClientMessage('not json')).toBeNull()
  })
})
```

## Hub Test Pattern

The hub is driven through a fake `Connection` that records what it was sent, so no socket is needed:

```typescript
const setup = (options: Partial<HubOptions> = {}) => {
  const hub = new Hub({ maxTalkMs: 5_000, historyLimit: 50, ...options })
  const connect = (id: string, channel?: string) => {
    const conn = new FakeConn(id)
    hub.connect(conn)
    if (channel) hub.handleMessage(id, { type: 'join', channel, name: id })
    return conn
  }
  return { hub, connect }
}

test('disconnecting while talking frees the floor', () => {
  const { hub, connect } = setup()
  connect('alice', 'ops')
  const bob = connect('bob', 'ops')

  hub.handleMessage('alice', { type: 'ptt_down' })
  hub.handleAudio('alice', frame())
  hub.disconnect('alice')

  expect(bob.last('floor_released').reason).toBe(ReleaseReason.DISCONNECTED)
})
```

Model providers are replaced by an object literal typed as `Summarizer`, `Translator` or `Transcriber` — never by a network mock.

## Provider Client Test Pattern

A provider client (`GroqTranscriber`, `DeepgramTranscriber`, `GeminiTranscriber`) is the code that makes the HTTP call, so its spec lets it make one: to `fakeProvider`, a stand-in on a local port that records each request and answers with whatever the spec chose. Nothing leaves the machine and `fetch` is not mocked.

```typescript
let groq: FakeProvider

afterEach(() => groq.close())

test('a refused request is an error that names the status', async () => {
  groq = await fakeProvider({ status: 429, body: { error: { message: 'Rate limit reached' } } })
  const transcriber = new GroqTranscriber({ apiKey: 'k', baseUrl: groq.baseUrl })

  await expect(transcriber.transcribe(Buffer.alloc(640), 16_000)).rejects.toThrow(
    /Groq answered 429/,
  )
})
```

Cover for each client: what it sends (path, key header, the clip as WAV, the language hint present and absent), the transcript it returns, an empty transcript for a clip with no speech, and a refusal. `fakeProvider(null)` never answers, for the timeout case. Helper: `server/__tests__/helpers/fakeProvider.ts`.

`ClaudeTranslator` is tested the same way: its spec hands it a real Anthropic SDK client whose `baseURL` is the stand-in (`new Anthropic({ apiKey: 'test-key', baseURL: claude.baseUrl, maxRetries: 0 })`) and answers with a Messages API reply cut down to what the translator reads.

## Integration Test Pattern

Integration specs run the real layers together — real HTTP server, real WebSocket gateway, real hub — on a random port, and fake nothing. They live in `__tests__/integration/` and complement the unit specs, never replace them.

```typescript
beforeAll(async () => {
  app = createApp({
    maxTalkMs: 5_000,
    historyLimit: 50,
    heartbeatMs: 15_000,
    maxBufferedBytes: 64 * 1024,
  })
  await new Promise<void>((resolve) => app.server.listen(0, resolve))
  port = (app.server.address() as AddressInfo).port
})

afterAll(() => app.close())
```

Reference spec: `server/__tests__/integration/createApp.spec.ts`. The specs share `SocketClient` (`server/__tests__/helpers/SocketClient.ts`), a real WebSocket client with `next('message_type')` and `nextAudio()`.

An outside service is the one thing an integration spec stands in for: `serverTranscription.spec.ts` points a real `DeepgramTranscriber` at `fakeProvider`, and `translation.spec.ts` gives the app a stand-in `Translator`. `SocketClient.has('message_type')` says, without waiting, whether a message has arrived: use it to check that something was not sent, after awaiting a later message.

## Component Test Pattern (web client)

Components take the state as a prop and call the store singleton, so a spec builds a state with `makeState()` and replaces the store with spies. `vi.mock` goes above the import of the component.

```typescript
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { makeFloor, makeState } from '../helpers/makeState'

vi.mock('@/store/store', async () => {
  const { createMockStore } = await import('../helpers/mockStore')
  return { store: createMockStore() }
})

import TalkButton from '@/components/TalkButton'
import { store } from '@/store/store'

beforeEach(() => vi.clearAllMocks())

describe('TalkButton', () => {
  test('shows listening while someone else is talking', () => {
    render(<TalkButton state={makeState({ floor: makeFloor() })} />)
    expect(screen.getByTestId('talk-label')).toHaveTextContent('Listening')
  })

  test('pressing the button asks for the floor', async () => {
    const user = userEvent.setup()
    render(<TalkButton state={makeState()} />)
    await user.pointer({ keys: '[MouseLeft>]', target: screen.getByTestId('talk-button') })
    expect(store.press).toHaveBeenCalledTimes(1)
  })
})
```

- `web/__tests__/helpers/makeState.ts` — `makeState()` (joined, online, mic ready, Alice and Bob on "ops"), `makeFloor()`, `makeTransmission()`; pass a patch to change what the test is about
- `web/__tests__/helpers/mockStore.ts` — `createMockStore()`: every store method as a `vi.fn()`
- `web/__tests__/helpers/fakeContext.ts` — `createFakeContext()`: a canvas 2D context whose drawing calls are spies, with the colour of every stroke and fill recorded. The drawing functions (`drawNet`, `drawReach`) and `Mesh` are tested against it
- `web/vitest.setup.ts` adds the jest-dom matchers, an in-memory `localStorage`, and what jsdom lacks: a few DOM methods, a canvas that hands back no context, and a `matchMedia` that answers as a laptop does (a mouse, no wish for less motion). After each test it unmounts, clears storage, and resets the page address and theme
- A dialog in the setup opens and closes by its `open` attribute only, and `ResizeObserver` never fires: a spec about Escape sends the dialog's `close` event, and a spec about resizing stubs its own observer
- A component whose markup depends on measured layout (`People` and how many fit its row) mocks the hook that measures (`usePlaces`), and the hook has its own spec
- A spec about a touch screen or reduced motion spies on `window.matchMedia`; a spec about layout (scrolling, sizes) spies on the getter jsdom leaves at zero (`scrollHeight`, `offsetTop`, `clientWidth`)
- Reach for `fireEvent` only where `user-event` has no way to say it (a key repeat, the window losing focus, scrolling an element, resizing the window), and say why in a comment

## Store Test Pattern (web client)

`OngeaStore` is tested against a fake `WebSocket` (`vi.stubGlobal`) that records what was sent and lets the spec play the server, with `AudioEngine` and `Dictation` mocked and fake timers for the hang time, notices and reconnects:

```typescript
const { store, socket } = await joinChannel()
store.press()
socket.receive({ type: 'floor_denied', holder: BOB })

expect(store.getSnapshot().notice).toBe('Bob is talking')
vi.advanceTimersByTime(3_000)
expect(store.getSnapshot().notice).toBeNull()
```

Reference spec: `web/__tests__/store/OngeaStore.spec.ts`.

`AudioEngine` has no Vitest spec: it is Web Audio and the microphone from end to end, which jsdom does not have. The Chromium E2E spec covers it with a simulated microphone.

## E2E Tests (Playwright)

- E2E spec files live in `e2e/`
- Two projects in `playwright.config.ts`: `server` runs `server.spec.ts` with the `request` fixture and no browser; `chromium` runs every other spec against the web client
- Playwright reuses whatever is already running (`npm run dev`), or starts the server (`npm start`) and the web client's dev server itself and stops them afterwards
- Set `E2E_SERVER_URL` / `E2E_WEB_URL` to point the specs somewhere else
- Chromium runs with a simulated microphone (`--use-fake-device-for-media-stream`) that is granted without a prompt, so a spec can hold the talk button and another page really receives audio
- Open one browser context per person (`browser.newContext()`); each gets its own storage and socket
- Browser specs find elements by `data-testid`, and read state from the `data-*` attributes (`data-mode`, `data-state`) instead of colours or class names. The one exception is the theme spec, which compares the page background across themes to prove the stylesheet answers to `data-theme`
- Use a fresh channel name per run (`e2e-${Date.now()}`): the server keeps its log in memory between specs
- A layout that only breaks on a small screen gets a spec with a phone-sized viewport (`test.use({ viewport })`), like `e2e/phone.spec.ts`
- First time on a machine: `npx playwright install chromium`

```typescript
import { expect, test } from '@playwright/test'

test('the health endpoint reports the server is up', async ({ request }) => {
  const response = await request.get('/health')
  expect(response.status()).toBe(200)
})
```

```typescript
test('an invite link fills in the channel', async ({ page }) => {
  await page.goto('/#night-shift')
  await expect(page.getByTestId('join-channel')).toHaveValue('night-shift')
})
```

Reference spec for a conversation between several people: `e2e/two-browsers.spec.ts`.

When a spec needs many people and only one of them has to be a browser, the rest are mock listeners: `joinMockListener(server, channel, name)` in `e2e/helpers/` opens a bare socket that joins, and can hold the floor with `startTalking()` / `stopTalking()`. Make them `leave()` in `test.afterEach`. Reference spec: `e2e/crowd.spec.ts`. The same helper drives `npm run crowd`.

## Rules

- **Every new component requires a matching spec**, created in the same conversation. Run the spec and confirm it passes before reporting the task complete.
- **Every new `lib/` function, hook, store behaviour and hub behaviour requires a spec** too.
- Cover at minimum for components: renders with required props, each conditional/variant branch, and every store method called with the correct argument on the user interaction that triggers it. Use `@testing-library/user-event` for interactions, not `fireEvent`.
- Use `vi.fn()`, `vi.mock()`, `vi.mocked()` — never `jest.fn()` or `jest.mock()`
- `vi.mock()` calls must be at the top of the file, before any imports of the module under test
- Assert with `expect(...)`. Compare protocol values against the enums (`ErrorCode.BAD_MESSAGE`), not raw strings
- Give an assertion a message when the number alone would not explain a failure: `expect(bob.audio, 'bob hears alice').toHaveLength(1)`
- Place tests in `__tests__/` mirroring the source tree — do not co-locate with source files
- Import source through `@/`; test helpers inside `__tests__/` may use relative imports
- Keep waits short and deterministic: prefer awaiting an event over sleeping
