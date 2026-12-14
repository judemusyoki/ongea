---
paths:
  - '**/__tests__/**'
  - '**/*.spec.*'
  - 'e2e/**'
---

# Testing

## Current State

- **Unit & integration tests**: Vitest — 9 spec files, 38 passing tests, all in `server/__tests__/`
- **Component tests**: Vitest + `@testing-library/react` in `web/__tests__/` — arrive with the web client
- **E2E tests**: Playwright in `e2e/` — 3 specs against the running server; browser specs arrive with the web client
- **Test runner**: Vitest (NOT Jest, NOT `node:test` — do not use `jest.fn()`, `node:assert`, etc.)
- **Commands**: `npm test`, `npm run test:watch`, `npm run test:e2e`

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

Model providers are replaced by an object literal typed as `Summarizer` or `Transcriber` — never by a network mock.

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

Reference spec: `server/__tests__/integration/createApp.spec.ts`.

## Component Test Pattern (web client)

```typescript
import { describe, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import TalkButton from '@/components/TalkButton'

describe('TalkButton', () => {
  test('renders the label', () => {
    render(<TalkButton disabled={false} onPress={vi.fn()} onRelease={vi.fn()} />)
    expect(screen.getByTestId('talk-button')).toBeInTheDocument()
  })

  test('calls onPress when the button is pressed', async () => {
    const onPress = vi.fn()
    render(<TalkButton disabled={false} onPress={onPress} onRelease={vi.fn()} />)
    await userEvent.pointer({ keys: '[MouseLeft>]', target: screen.getByTestId('talk-button') })
    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
```

## E2E Tests (Playwright)

- E2E spec files live in `e2e/`
- Playwright reuses a server that is already running (`npm run dev`), or starts one with `npm start` and stops it afterwards — see `playwright.config.ts`
- Set `E2E_SERVER_URL` to point the specs at a different server
- Specs that only call the server use the `request` fixture and need no browser
- Browser specs (with the web client) prefer `data-testid` attributes over generic selectors

```typescript
import { expect, test } from '@playwright/test'

test('the health endpoint reports the server is up', async ({ request }) => {
  const response = await request.get('/health')
  expect(response.status()).toBe(200)
})
```

## Rules

- **Every new component requires a matching spec**, created in the same conversation. Run the spec and confirm it passes before reporting the task complete.
- **Every new `lib/` function and every new hub behaviour requires a spec** too.
- Cover at minimum for components: renders with required props, each conditional/variant branch, and every callback prop invoked with the correct argument on the user interaction that triggers it. Use `@testing-library/user-event` for interactions, not `fireEvent`.
- Use `vi.fn()`, `vi.mock()`, `vi.mocked()` — never `jest.fn()` or `jest.mock()`
- `vi.mock()` calls must be at the top of the file, before any imports of the module under test
- Assert with `expect(...)`. Compare protocol values against the enums (`ErrorCode.BAD_MESSAGE`), not raw strings
- Give an assertion a message when the number alone would not explain a failure: `expect(bob.audio, 'bob hears alice').toHaveLength(1)`
- Place tests in `__tests__/` mirroring the source tree — do not co-locate with source files
- Import source through `@/`; test helpers inside `__tests__/` may use relative imports
- Keep waits short and deterministic: prefer awaiting an event over sleeping
