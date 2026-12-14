---
paths:
  - '**/src/types/**'
---

# Types

## Organization

- **Shared** (`shared/src/types/index.ts`): the wire protocol — `Member`, `Transmission`, `ClientMessage`, `ServerMessage`. One file, because the messages are one contract.
- **Workspace-level** (`server/src/types/`, `web/src/types/`): option and state types for that side, one file per module — `hub.ts`, `gateway.ts`, `app.ts`, `ai.ts`

## Naming Conventions

- **Types**: PascalCase — `Member`, `HubOptions`, `ActiveTransmission`
- **Type files**: lowercase module name — `hub.ts`, `ai.ts`
- **Props types** live with their component, not here

## Patterns

```typescript
// Object shape
export type Member = {
  id: string
  name: string
}

// A seam another module implements (a class can `implements` a type)
export type Transcriber = {
  /** `pcm` is mono signed 16-bit little-endian audio at `sampleRate`. */
  transcribe(pcm: Buffer, sampleRate: number): Promise<string>
}

// Composition instead of duplication
export type AppOptions = HubOptions & GatewayOptions

// Discriminated union, tagged by a string literal
export type ClientMessage = { type: 'join'; channel: string; name: string } | { type: 'leave' }

// Narrowing a union to one member
type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>
```

## Rules

- Use `type` (not `interface`) for object shapes — ESLint enforces it
- Export all types — no private types in module files; a type a module needs goes in `types/`
- Group related types in the same file by module
- Import types with `import type`
- Use optional properties (`?`) for fields that may not exist, and `| null` for fields that exist but are empty (`transcript: string | null`)
- Use intersection (`&`), `Pick<>`, `Omit<>`, `Partial<>` for derivation instead of duplicating fields
- Give a field a `/** comment */` when its unit or meaning is not obvious from the name (`/** Unix epoch milliseconds. */`)
