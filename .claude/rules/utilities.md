---
paths:
  - '**/src/lib/**'
---

# Utilities & Lib Functions

## Organization

- **Server** (`server/src/lib/`): helpers the server modules share
- **Web** (`web/src/lib/`): client-side helpers
- Subdirectories for related utilities once there are several: `audio/`, `socket/`

## Server Utilities

| File                    | Purpose                                                     |
| ----------------------- | ----------------------------------------------------------- |
| `parseClientMessage.ts` | Validates a text frame; returns a `ClientMessage` or `null` |
| `toBuffer.ts`           | Flattens a `ws` frame into one `Buffer`                     |
| `sendJson.ts`           | Ends an HTTP response with a JSON body                      |
| `intFromEnv.ts`         | Reads a positive whole number from the environment          |
| `logEvent.ts`           | Writes one JSON log line to stdout                          |
| `formatTime.ts`         | `HH:MM:SS` in UTC for an epoch timestamp                    |
| `buildSummaryPrompt.ts` | Builds the user message sent to the summariser              |

## Rules

- Use named exports (not default) for utility functions
- One function per file, file named after the function
- Write them as arrow-function constants with explicit parameter and return types
- A one-line `/** comment */` above each says what it returns
- Keep them pure where possible: no hidden state, no reading the environment except in a function whose job that is (`intFromEnv`)
- Client-side utilities that access `window`/`localStorage` must check `typeof window !== 'undefined'`
- Every `lib/` function gets a spec in `__tests__/lib/`

## Patterns

```typescript
// Pure utility
/** `HH:MM:SS` in UTC for an epoch-milliseconds timestamp. */
export const formatTime = (epochMs: number): string => {
  return new Date(epochMs).toISOString().slice(11, 19)
}

// Utility that takes its dependencies as arguments
/** Ends an HTTP response with a JSON body, readable from any origin. */
export const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

// Client utility with browser check
export const savePreference = (key: string, value: string): void => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(`ongea:${key}`, value)
  }
}
```
