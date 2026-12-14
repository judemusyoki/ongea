import { vi } from 'vitest'

/** A stand-in for the store singleton: every method a component may call, as a spy. */
export const createMockStore = () => ({
  join: vi.fn().mockResolvedValue(undefined),
  leave: vi.fn(),
  press: vi.fn(),
  release: vi.fn(),
  catchUp: vi.fn(),
  markSeen: vi.fn(),
  setLanguage: vi.fn(),
  setTheme: vi.fn(),
  subscribe: vi.fn(() => () => {}),
  getSnapshot: vi.fn(),
  audio: { readLevel: vi.fn(() => 0) },
})
