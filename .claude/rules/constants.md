---
paths:
  - '**/src/constants/**'
---

# Constants & Enums

## Organization

- **Shared** (`shared/src/constants/`): values both the server and the client must agree on — `Audio.ts`, `ErrorCode.ts`, `ReleaseReason.ts`, `TranscriptionSource.ts`, `Language.ts`, `LanguageNames.ts`. One export per file, file named after it.
- **Workspace-level** (`server/src/constants/`, `web/src/constants/`): limits and defaults for that side only, grouped by the module that uses them — `hub.ts`, `gateway.ts`, `summarizer.ts`, `defaults.ts`

## Naming Conventions

- **Enum names**: PascalCase — `ReleaseReason`, `ErrorCode`, `TranscriptionSource`
- **Enum values**: UPPER_SNAKE_CASE — `NOT_IN_CHANNEL`, `SUMMARY_FAILED`
- **Constants**: UPPER_SNAKE_CASE — `MAX_PAYLOAD_BYTES`, `CHANNEL_PATTERN`, `HISTORY_ON_JOIN`
- **Files**: PascalCase matching the export for a single enum or object (`ErrorCode.ts`, `Audio.ts`); lowercase module name for a group of related limits (`hub.ts`)

## Patterns

```typescript
// String enum: the value is what travels on the wire
export enum ReleaseReason {
  RELEASED = 'released',
  TIMEOUT = 'timeout',
  DISCONNECTED = 'disconnected',
}

// Configuration constant with as const
export const AUDIO = {
  sampleRate: 16_000,
  channels: 1,
  format: 'pcm_s16le',
} as const

// A limit, with a comment when the number needs explaining
/** Clips shorter than this are button taps, not speech. */
export const MIN_TRANSCRIBE_MS = 300
```

## Rules

- Use TypeScript `enum` for fixed sets of string/number values
- Use `as const` objects for configuration maps with more than one field
- A lookup keyed by an enum is typed `Record<TheEnum, …>`, so adding an enum value without its entry is a type error (`LANGUAGE_NAMES: Record<Language, string>`)
- An enum's string values are part of the wire protocol — never change one without changing both sides
- No magic numbers in module code: a limit or default gets a named constant here, with a comment saying what it bounds
- Keep a constant in the workspace that uses it — only promote to `shared/` if both the server and the client need it
- Message `type` tags (`'join'`, `'floor_granted'`) are the one exception to the enum rule: they stay string literals in the message unions
