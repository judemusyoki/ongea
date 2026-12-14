import { describe, expect, test } from 'vitest'

import { setWashOrigin } from '@/lib/setWashOrigin'

/** A 120 × 44 button whose top left corner is at (100, 40) in the window. jsdom has no layout, so the box is handed over. */
const makeButton = () => {
  const button = document.createElement('button')
  button.getBoundingClientRect = () => new DOMRect(100, 40, 120, 44)
  return button
}

const origin = (button: HTMLElement) => [
  button.style.getPropertyValue('--wash-x'),
  button.style.getPropertyValue('--wash-y'),
]

describe('setWashOrigin', () => {
  test("gives the point in the button's own pixels", () => {
    const button = makeButton()
    setWashOrigin(button, { x: 130, y: 50 })
    expect(origin(button)).toEqual(['30px', '10px'])
  })

  test('rounds to whole pixels', () => {
    const button = makeButton()
    setWashOrigin(button, { x: 130.6, y: 50.2 })
    expect(origin(button)).toEqual(['31px', '10px'])
  })

  test.each([
    ['above and to the left', { x: 90, y: 30 }, ['0px', '0px']],
    ['below and to the right', { x: 400, y: 300 }, ['120px', '44px']],
  ])('keeps a point %s on the nearest edge', (_where, point, expected) => {
    const button = makeButton()
    setWashOrigin(button, point)
    expect(origin(button)).toEqual(expected)
  })

  test('replaces the origin it set before', () => {
    const button = makeButton()
    setWashOrigin(button, { x: 130, y: 50 })
    setWashOrigin(button, { x: 220, y: 84 })
    expect(origin(button)).toEqual(['120px', '44px'])
  })
})
