import { afterEach, describe, expect, test, vi } from 'vitest'

import { downloadText } from '@/lib/downloadText'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('downloadText', () => {
  test('hands the browser the text as a file with that name, then lets the address go', async () => {
    vi.useFakeTimers()
    // jsdom has no object URLs.
    const createObjectURL = vi.fn((_file: Blob) => 'blob:record')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    downloadText('ongea-ops-2026-12-14.txt', 'gate two is clear\n')

    const link = click.mock.contexts[0] as HTMLAnchorElement | undefined
    expect(link?.download).toBe('ongea-ops-2026-12-14.txt')
    expect(link?.href).toBe('blob:record')
    const file = createObjectURL.mock.calls[0]![0]
    expect(file.type).toBe('text/plain;charset=utf-8')
    expect(file.size).toBe('gate two is clear\n'.length)
    expect(document.querySelector('a')).toBeNull()

    expect(revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(10_000)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:record')
  })
})
