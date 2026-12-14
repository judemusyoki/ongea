import { describe, expect, test } from 'vitest'

import { isTyping } from '@/lib/isTyping'

describe('isTyping', () => {
  test.each(['input', 'textarea', 'select'])('is true for a <%s>', (tag) => {
    expect(isTyping(document.createElement(tag))).toBe(true)
  })

  test('is true for an editable element', () => {
    const div = document.createElement('div')
    Object.defineProperty(div, 'isContentEditable', { value: true })
    expect(isTyping(div)).toBe(true)
  })

  test('is true anywhere inside a dialog, where space presses its buttons', () => {
    const dialog = document.createElement('dialog')
    const button = document.createElement('button')
    const label = document.createElement('span')
    dialog.append(button, label)
    document.body.append(dialog)

    expect(isTyping(button)).toBe(true)
    expect(isTyping(label)).toBe(true)
    expect(isTyping(dialog)).toBe(true)
    dialog.remove()
  })

  test('is false for a button, the page, and nothing', () => {
    expect(isTyping(document.createElement('button'))).toBe(false)
    expect(isTyping(document.body)).toBe(false)
    expect(isTyping(null)).toBe(false)
  })
})
