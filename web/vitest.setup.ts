import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Force a working Storage in the test environment. Newer Node versions expose a
// native `localStorage` global without the Storage methods, which shadows
// jsdom's. Replacing it here gives every test a real, in-memory Storage.
class MemoryStorage implements Storage {
  private store: Record<string, string> = {}
  get length(): number {
    return Object.keys(this.store).length
  }
  clear(): void {
    this.store = {}
  }
  getItem(key: string): string | null {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key]! : null
  }
  key(index: number): string | null {
    return Object.keys(this.store)[index] ?? null
  }
  removeItem(key: string): void {
    delete this.store[key]
  }
  setItem(key: string, value: string): void {
    this.store[key] = String(value)
  }
}

for (const target of [window, globalThis]) {
  Object.defineProperty(target, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
    writable: true,
  })
}

// jsdom has no layout, so these DOM methods do not exist there.
Element.prototype.scrollIntoView = vi.fn()
Element.prototype.setPointerCapture = vi.fn()
Element.prototype.releasePointerCapture = vi.fn()

// Nor is there a canvas to draw on: asking for one gets nothing, quietly. The specs that draw hand over a fake.
HTMLCanvasElement.prototype.getContext = (() => null) as HTMLCanvasElement['getContext']

// A dialog in jsdom cannot be opened or closed. These do the part the app relies on: the `open`
// attribute, and the `close` event that tells it the dialog went away.
HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  if (!this.open) return
  this.open = false
  this.dispatchEvent(new Event('close'))
}

// Nothing is ever resized in jsdom, so this observer never has anything to say. A spec about
// resizing stubs its own.
globalThis.ResizeObserver = class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

// jsdom has no media queries either. This one answers as a laptop does: a mouse, and no wish for
// less motion. A spec about anything else spies on `window.matchMedia`.
Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  writable: true,
  value: (query: string) => ({
    matches: query === '(pointer: fine)',
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  delete document.documentElement.dataset.theme
  history.replaceState(null, '', '/')
})
