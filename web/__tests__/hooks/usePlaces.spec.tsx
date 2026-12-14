import { act, render, screen } from '@testing-library/react'
import type { FC } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { usePlaces } from '@/hooks/usePlaces'
import { Theme } from '@/constants/Theme'

/** Stands in for the browser's ResizeObserver: a spec calls `resize()` to say the row changed size. */
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = []
  observed: Element[] = []
  disconnected = false

  constructor(private readonly callback: () => void) {
    FakeResizeObserver.instances.push(this)
  }

  observe(element: Element): void {
    this.observed.push(element)
  }

  unobserve(): void {}

  disconnect(): void {
    this.disconnected = true
  }

  resize(): void {
    this.callback()
  }
}

/** What the stylesheet would give the row. jsdom has no stylesheet or layout, so a spec says. */
let row: { width: number; slot: string; rows: string; gap: string }

const Row: FC<{ crowded: boolean; theme?: Theme }> = ({ crowded, theme = Theme.DARK }) => {
  const { list, places } = usePlaces(crowded, theme)
  return <ul ref={list} data-testid='row' data-places={String(places)} />
}

const places = () => screen.getByTestId('row').getAttribute('data-places')

beforeEach(() => {
  row = { width: 312, slot: '56px', rows: '2', gap: '8px' }
  FakeResizeObserver.instances = []
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => row.width)
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    () =>
      ({
        columnGap: row.gap,
        getPropertyValue: (name: string) =>
          name === '--slot' ? row.slot : name === '--rows' ? row.rows : '',
      }) as CSSStyleDeclaration,
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('usePlaces', () => {
  test('has room for everyone while the row is not crowded, and does not measure', () => {
    render(<Row crowded={false} />)
    expect(places()).toBe('Infinity')
    expect(FakeResizeObserver.instances).toHaveLength(0)
  })

  test('counts the places from the width and what the stylesheet says, before the first paint', () => {
    render(<Row crowded />)
    // 5 across (5 × 56 + 4 × 8 = 312) on 2 rows.
    expect(places()).toBe('10')
  })

  test('counts again when the row is resized', () => {
    render(<Row crowded />)
    const [observer] = FakeResizeObserver.instances
    expect(observer!.observed).toEqual([screen.getByTestId('row')])

    row.width = 184
    act(() => observer!.resize())
    expect(places()).toBe('6')
  })

  test('counts again when the theme changes, since each theme sizes the places its own way', () => {
    const { rerender } = render(<Row crowded theme={Theme.DARK} />)
    expect(places()).toBe('10')

    row = { width: 312, slot: '92px', rows: '4', gap: '8px' }
    rerender(<Row crowded theme={Theme.BASIC} />)
    expect(places()).toBe('12')
    expect(FakeResizeObserver.instances[0]!.disconnected).toBe(true)
    expect(FakeResizeObserver.instances).toHaveLength(2)
  })

  test('starts measuring when the row becomes crowded, and stops when it no longer is', () => {
    const { rerender } = render(<Row crowded={false} />)
    rerender(<Row crowded />)
    expect(places()).toBe('10')

    rerender(<Row crowded={false} />)
    expect(places()).toBe('Infinity')
    expect(FakeResizeObserver.instances[0]!.disconnected).toBe(true)
  })

  test('stops watching the row once removed', () => {
    const { unmount } = render(<Row crowded />)
    unmount()
    expect(FakeResizeObserver.instances[0]!.disconnected).toBe(true)
  })
})
