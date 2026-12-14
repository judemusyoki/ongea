import { describe, expect, test } from 'vitest'

import { getCentre } from '@/lib/getCentre'

describe('getCentre', () => {
  test('is the middle of the element in the window', () => {
    const element = document.createElement('div')
    // jsdom has no layout, so the box is handed over.
    element.getBoundingClientRect = () => new DOMRect(100, 40, 60, 20)
    expect(getCentre(element)).toEqual({ x: 130, y: 50 })
  })
})
